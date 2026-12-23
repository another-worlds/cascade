"""The control room of the distribution centre «Перевал», built and lit in Blender.

    blender --background --factory-startup --python apps/mvp/models/make_control.py -- [cull|grey|draft|final]

From here the hall is run: a long window over it with bent ribs, two posts of
screens before the window, a table with the hall drawn in light over it, the
plan of the hall on the end wall, racks of machines, a bunk for the night
shift. Dark and blue: the screens and the hall give the light. The look
follows the traffic control room of the Idris-P, the command room of the Odin
and the security room of the QV Planet station of Star Citizen (links in
docs/plans/showcase/README.md). The plan is control.json; the terminal, the
tea, the chest, the switch, the note, the door, the glass and the people are
drawn by src/region/, the map and the light over the table by src/holo.mjs.
Everything here is built from the floor at 0 and raised to its storey at the
end. Writes control_parts.bin, control_parts.json, control_light.webp.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import grid  # noqa: E402
from gear import coat, helmet, hose  # noqa: E402
from hard import LOW, RING, Face, Hard  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'control.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
X0, UP, Z0, X1, ROOF, Z1 = PLAN['room']
TOP = round(ROOF - UP, 3)
ROOM = [X0, 0, Z0, X1, TOP, Z1]
BODY = {n: [b[0], b[1] - UP, b[2], b[3], b[4] - UP, b[5]] for n, b in PLAN['bodies'].items()}
WARM, COLD, ICE, SEA, AMBER = 0xffc486, 0xc4dcff, 0x9cc8ff, 0x55c4e6, 0xff8a2c
W0, W1, SILL, HEAD = PLAN['window']
EAST = 2.28                 # how far the canopy over the window comes into the room
QUARTER = math.pi / 2


# ---- things

def screen(k, F, w, h, kind, case='dark'):
    """A monitor on the plate F: its case, black glass, what it shows."""
    r = k.r
    F.box(-w / 2 - .022, w / 2 + .022, -h / 2 - .022, h / 2 + .022, -.040, -.004, case, .008)
    if w > .6:
        F.box(-w * .30, w * .30, -h * .30, h * .26, -.070, -.036, 'upper', .012)
        for j in range(4):
            F.box(-w * .22, w * .22, -h * .20 + j * .034, -h * .20 + .014 + j * .034, -.073, -.066, 'black', 0)
        F.box(w * .20, w * .26, h * .12, h * .17, -.074, -.066, 'cyan', 0)
    F.box(-w / 2, w / 2, -h / 2, h / 2, -.006, .0, 'dull')

    def bar(a, c, e, g, m, q=.003):
        F.box(-w / 2 + w * a, -w / 2 + w * c, -h / 2 + h * e, -h / 2 + h * g, -.001, q, m)

    bar(.03, r.uniform(.30, .5), .90, .955, 'cyan')
    bar(.80, .97, .90, .955, r.choice(['cyan', 'amber', 'green']))
    if kind == 'list':
        for i in range(7):
            y = .78 - i * .108
            bar(.04, .075, y, y + .05, 'amber' if i in (2, 5) else 'green')
            bar(.11, .11 + r.uniform(.12, .30), y, y + .045, 'cyan')
            bar(.48, .48 + r.uniform(.08, .22), y, y + .045, 'cyan')
            bar(.80, .80 + r.uniform(.08, .17), y, y + .045, 'amber' if i in (2, 5) else 'cyan')
    elif kind == 'graph':
        bar(.04, .97, .08, .095, 'cyan')
        for i in range(11):
            x = .06 + i * .083
            bar(x, x + .05, .115, .115 + r.uniform(.12, .66), 'amber' if i in (3, 8) else 'cyan')
    elif kind == 'cams':
        for i in range(3):
            for j in range(2):
                x, y = .035 + i * .315, .06 + j * .42
                bar(x, x + .295, y, y + .39, 'scr', .002)
                a = x + r.uniform(.02, .12)
                bar(a, a + r.uniform(.06, .15), y + .02, y + r.uniform(.12, .28), 'scr2', .0035)
                bar(x + .02, x + .05, y + .33, y + .36, 'red' if (i, j) == (1, 1) else 'cyan', .0035)
    else:
        # A small plan: the frame of a hall, lines through it.
        bar(.04, .96, .07, .84, 'scr', .002)
        for i in range(5):
            bar(.60 + i * .07, .635 + i * .07, .16, .76, 'scr2', .0035)
        bar(.10, .52, .44, .47, 'cyan', .0035)
        bar(.38, .40, .12, .80, 'cyan', .0035)
        for _ in range(4):
            x, y = r.uniform(.10, .5), r.choice([.425, .425, .2, .7])
            bar(x, x + .025, y, y + .06, 'amber', .005)


def keys(k, F, w, h, nx, ny, lit=.3):
    """A sloping board of keys on the plate F."""
    r = k.r
    F.box(-w / 2, w / 2, -h / 2, h / 2, -.03, .0, 'dark', .008)
    a, b = w / nx, h / ny
    for i in range(nx):
        for j in range(ny):
            m = 'steel' if r.random() > lit else r.choice(['cyan', 'cyan', 'amber', 'green'])
            F.box(-w / 2 + a * (i + .16), -w / 2 + a * (i + .84), -h / 2 + b * (j + .18), -h / 2 + b * (j + .82), -.002, .012, m, .003 if m == 'steel' else 0)


def chair(k, x, z, pad='cloth'):
    """An operator's chair, its face to +x: a plate, a column, a shell with pads, arms with a stick on each."""
    k.tube((x, 0, z), (x, .028, z), .25, 'dark', n=22)
    k.tube((x, .028, z), (x, .34, z), .045, 'steel', n=14)
    k.tube((x, .25, z), (x, .36, z), .080, 'dark', n=16)
    k.box((x - .24, .35, z - .25), (x + .25, .41, z + .25), 'dark', .02)
    k.box((x - .21, .39, z - .20), (x + .25, .465, z + .20), pad, .035)
    for s in (-1, 1):
        k.box((x - .20, .39, z + s * .235 - .034), (x + .22, .495, z + s * .235 + .034), 'dark', .025)
    B = Face(k, (x - .235, .45, z), QUARTER, .17)
    B.box(-.235, .235, .0, .74, -.080, -.012, 'dark', .03)
    B.box(-.165, .165, .05, .35, -.02, .045, pad, .03)
    B.box(-.185, .185, .385, .67, -.02, .040, pad, .03)
    for s in (-1, 1):
        B.box(s * .205 - .034, s * .205 + .034, .09, .63, -.03, .078, 'dark', .025)
    B.box(-.05, .05, .70, .80, -.055, -.025, 'steel', .008)
    B.box(-.13, .13, .775, .955, -.065, .012, 'dark', .03)
    B.box(-.10, .10, .80, .93, .0, .040, pad, .02)
    B.box(-.237, .237, .695, .715, -.084, -.006, 'ora')
    for s in (-1, 1):
        k.box((x - .08, .36, z + s * .325 - .018), (x - .02, .64, z + s * .325 + .018), 'steel', .006)
        k.box((x - .16, .63, z + s * .325 - .045), (x + .22, .67, z + s * .325 + .045), 'dark', .015)
        k.tube((x + .15, .665, z + s * .325), (x + .175, .765, z + s * .325), .017, 'black', n=10)
        k.box((x + .02, .668, z + s * .325 - .02), (x + .06, .676, z + s * .325 + .02), 'cyan', 0)


def mug(k, x, y, z, mat):
    k.tube((x, y, z), (x, y + .095, z), .038, mat, n=14)
    k.tube((x, y + .086, z), (x, y + .0965, z), .031, 'black', n=14)
    k.box((x - .006, y + .025, z + .034), (x + .006, y + .075, z + .062), mat, .003)


# ---- the east side: the window over the hall

def east(k):
    e = k.side('+x')
    a, b = PLAN['door']
    k.flat(e, Z0 - .2, a - .30)
    k.doorway(e, a, b, 'ЗАЛ', 'signw', 'cold', deep=0, trim=(1, 0))
    k.flat(e, b + .235, W0 - .30)
    k.flat(e, W1 + .30, Z1 + .2)
    # Under the window: panels with slots, a deep sill, its edge painted.
    n = 8
    e.box(W0 - .3, W1 + .3, 0, .14, .03, .24, 'dark', 0)
    for i in range(n):
        p, q = W0 - .3 + (W1 - W0 + .6) * i / n + .006, W0 - .3 + (W1 - W0 + .6) * (i + 1) / n - .006
        e.box(p, q, .15, .80, .0, .24, 'upper', .02)
        if i % 2:
            for j in range(4):
                k.slant(e, p + .2, q - .2, (.30 + j * .09, -.008), (.35 + j * .09, -.034), .006, 'dark', 0)
    e.box(W0 - .3, W1 + .3, .80, SILL, -.20, .24, 'dark', .02)
    e.box(W0 - .28, W1 + .28, .832, .868, -.207, -.18, 'ora', .004)
    # The lintel with a cold line under it, a post on each side.
    e.box(W0 - .3, W1 + .3, HEAD, 2.80, -.16, .24, 'dark', .02)
    e.box(W0 + .12, W1 - .12, HEAD - .028, HEAD + .012, -.135, -.09, 'dim', 0)
    for p, q in ((W0 - .3, W0), (W1, W1 + .3)):
        e.box(p, q, SILL, HEAD, -.12, .24, 'dark', .02)
        e.box((p + q) / 2 - .03, (p + q) / 2 + .03, 1.05, 2.45, -.136, -.11, 'upper', .008)
    # The hole through the wall: its four sides from the posts on, a hand of steel at the foot. The wall
    # of the place ends in the same planes and takes the sun of the hall: nothing of it may show.
    for p, q in ((W0 - .03, W0 + .012), (W1 - .012, W1 + .03)):
        e.box(p, q, SILL - .02, HEAD + .02, -.115, 1.03, 'upper', 0)
    e.box(W0, W1, SILL - .03, SILL + .014, -.03, 1.03, 'steel', 0)
    e.box(W0, W1, HEAD - .012, HEAD + .03, -.03, 1.03, 'dark', 0)
    # The light of the hall.
    k.area(e.p((W0 + W1) / 2, (SILL + HEAD) / 2, -.02), (-1, -.16, 0), W1 - W0 - .3, HEAD - SILL - .1, (.62, .78, 1), 11, 130)
    canopy(k, e)
    for z in PLAN['struts']:
        strut(k, e, z)


def canopy(k, e):
    """The roof over the posts rises from the window into the room; its face carries the lamps."""
    lo, hi = (2.72, -.02), (3.46, -EAST)
    n = 7
    for i in range(n):
        p, q = Z0 - .2 + (Z1 - Z0 + .4) * i / n + .008, Z0 - .2 + (Z1 - Z0 + .4) * (i + 1) / n - .008
        k.slant(e, p, q, lo, hi, .06, 'upper' if i % 2 else 'wall', .025)
        if i % 2 == 0:
            at = lambda u: (lo[0] + (hi[0] - lo[0]) * u, lo[1] + (hi[1] - lo[1]) * u)
            down = lambda u, t: (at(u)[0] - t, at(u)[1] - t * .32)
            k.slant(e, p + .35, q - .35, down(.60, .035), down(.73, .035), .05, 'dark', .012)
            k.slant(e, p + .42, q - .42, down(.650, .045), down(.685, .045), .02, 'cold', 0)
            y, d = down(.66, .07)
            k.area(e.p((p + q) / 2, y, d), (-.25, -1, 0), .08, q - p - .9, COLD, 5.2, 140)
            k.cone(e.p((p + q) / 2, y - .05, d), e.p((p + q) / 2, 0, d - .6), COLD, 5.2, 130, reach=5)
        else:
            for j in range(5):
                u = .30 + j * .055
                k.slant(e, p + .5, q - .5, (lo[0] + (hi[0] - lo[0]) * u - .004, lo[1] + (hi[1] - lo[1]) * u), (lo[0] + (hi[0] - lo[0]) * (u + .025) - .004, lo[1] + (hi[1] - lo[1]) * (u + .025)), .012, 'dull', 0, front=True)
        k.slant(e, p, q, (3.52, -EAST - .02), (TOP + .02, -EAST + .30), .05, 'wall' if i % 3 else 'upper', .025)
    e.box(Z0 - .2, Z1 + .2, 3.38, 3.54, -EAST - .06, -EAST + .10, 'dark', .02)
    # On its edge a line of light one never sees, only what it does to the beams.
    e.box(Z0 + .4, Z1 - .4, 3.545, 3.56, -EAST + .02, -EAST + .07, 'dim', 0)
    k.area(e.p((Z0 + Z1) / 2, 3.58, -EAST - .02), (-.55, 1, 0), .06, Z1 - Z0 - 1.0, ICE, 9, 165)
    k.slant(e, Z0 - .3, Z1 + .3, (2.80, -.02), (3.56, -EAST + .02), .02, 'dark', 0, dens=.5)
    k.slant(e, Z0 - .3, Z1 + .3, (3.46, -EAST + .08), (TOP + .06, -EAST + .40), .02, 'dark', 0, dens=.5)


def strut(k, e, z):
    """A bent rib before the window: its foot on the floor, its arm under the canopy."""
    e.box(z - .11, z + .11, 0, 2.80, -.17, .1, 'dark', .03)
    e.box(z - .16, z + .16, 0, .11, -1.04, .05, 'dark', .02)
    e.box(z - .164, z + .164, .02, .09, -1.045, -.78, 'hazard', 0)
    for p, q, w in (((.02, -.88), (1.05, -.12), .15), ((1.86, -.10), (3.30, -1.96), .17)):
        k.bar(e.p(z, *p), e.p(z, *q), w, .22, 'upper', .02)
        # The painted edge on the side of the room.
        L = math.hypot(q[0] - p[0], q[1] - p[1])
        n = ((q[1] - p[1]) / L, -(q[0] - p[0]) / L)
        n = n if n[1] < 0 else (-n[0], -n[1])
        s = w / 2 + .004
        k.bar(e.p(z, p[0] + n[0] * s + (q[0] - p[0]) * .06, p[1] + n[1] * s + (q[1] - p[1]) * .06), e.p(z, q[0] + n[0] * s - (q[0] - p[0]) * .06, q[1] + n[1] * s - (q[1] - p[1]) * .06), .012, .12, 'ora', 0)
    e.box(z - .03, z + .03, 1.20, 1.56, -.184, -.165, 'black', .004)
    for i, m in enumerate(('green', 'cyan', 'amber')):
        e.box(z - .014, z + .014, 1.26 + i * .09, 1.29 + i * .09, -.190, -.18, m, 0)


# ---- the desk with its two posts

def desk(k):
    x0, z0, x1, z1, h = PLAN['desk']
    r, seats = k.r, PLAN['seats']
    knees = [(z - .55, z + .55) for z in seats]
    cuts = [z0, *[v for q in knees for v in q], z1]
    for a, b in zip(cuts[::2], cuts[1::2]):
        k.box((x0 + .14, 0, a + .04), (x1 - .08, .10, b - .04), 'dark', 0)
        k.box((x0 + .10, .10, a + .006), (x1 - .02, h - .10, b - .006), 'upper', .02)
        n = max(1, round((b - a) / .62))
        for i in range(n):
            p, q = a + .03 + (b - a - .06) * i / n + .012, a + .03 + (b - a - .06) * (i + 1) / n - .012
            what = r.random()
            if what < .45:
                for j in range(3):
                    k.box((x0 + .084, .13 + j * .185, p), (x0 + .12, .30 + j * .185, q), 'wall', .012)
                    k.box((x0 + .066, .255 + j * .185, (p + q) / 2 - .08), (x0 + .09, .273 + j * .185, (p + q) / 2 + .08), 'ora', .004)
            elif what < .75:
                k.box((x0 + .084, .13, p), (x0 + .12, h - .13, q), 'dark', .012)
                for j in range(7):
                    k.box((x0 + .074, .18 + j * .06, p + .05), (x0 + .09, .205 + j * .06, q - .05), 'steel', 0)
            else:
                k.box((x0 + .084, .13, p), (x0 + .12, h - .13, q), 'wall', .012)
                k.box((x0 + .076, .46, p + .08), (x0 + .09, .60, q - .08), 'black', .004)
                for j in range(4):
                    k.box((x0 + .070, .51, p + .12 + j * .07), (x0 + .08, .54, p + .15 + j * .07), r.choice(['green', 'cyan', 'amber']), 0)
    for a, b in knees:
        k.box((x1 - .14, .02, a - .02), (x1 - .04, h - .10, b + .02), 'dark', 0)
        k.tube((x1 - .34, .16, a), (x1 - .34, .16, b), .022, 'steel', n=10, caps=False)
        k.box((x1 - .152, .50, a + .10), (x1 - .13, .54, b - .10), 'dim', 0)
    # The top: a dark slab, a pale skin, a line of light along its edge.
    k.box((x0 - .03, h - .10, z0 - .03), (x1 + .02, h - .035, z1 + .03), 'dark', .015)
    k.box((x0 - .02, h - .035, z0 - .02), (x1 + .01, h, z1 + .02), 'upper', .010)
    k.box((x0 - .038, h - .088, z0 + .06), (x0 - .026, h - .050, z1 - .06), 'cyan', 0)
    for z in seats:
        post(k, x0, x1, h, z)
    # Between the posts: the loudspeaker, the red button under a cover, folders.
    z = sum(seats) / 2
    F = Face(k, (x1 - .30, h + .16, z), -QUARTER, .5)
    F.box(-.36, .36, -.15, .15, -.08, .0, 'wall', .02)
    for j in range(5):
        F.box(-.31, -.03, -.09 + j * .04, -.075 + j * .04, -.002, .004, 'black')
    F.box(.04, .31, -.10, .10, -.004, .008, 'hazard')
    k.tube(F.p(.175, 0, .008), F.p(.175, 0, .035), .062, 'dark', n=20)
    k.tube(F.p(.175, 0, .035), F.p(.175, 0, .060), .046, 'red', n=20)
    for i, (m, t) in enumerate((('ora', .05), ('teal', .04), ('linen', .06), ('dark', .045), ('yell', .04))):
        k.box((x0 + .30, h, z + .62 + i * .062), (x0 + .56, h + .30 - (i % 3) * .02, z + .62 + i * .062 + t), m, .006)
    # At the ends: a printer with its paper, a pile of handsets.
    k.box((x0 + .16, h, z1 - .72), (x0 + .60, h + .22, z1 - .22), 'wall', .025)
    k.box((x0 + .135, h + .07, z1 - .64), (x0 + .20, h + .10, z1 - .30), 'black', .004)
    k.box((x0 + .02, h + .062, z1 - .60), (x0 + .19, h + .068, z1 - .34), 'white2', 0)
    k.box((x0 + .20, h + .222, z1 - .66), (x0 + .34, h + .226, z1 - .52), 'cyan', 0)
    k.box((x0 + .22, h, z0 + .20), (x0 + .62, h + .10, z0 + .80), 'dark', .02)
    for i in range(5):
        k.box((x0 + .30, h + .08, z0 + .245 + i * .11), (x0 + .36, h + .27, z0 + .30 + i * .11), 'black', .010)
        k.tube((x0 + .33, h + .27, z0 + .285 + i * .11), (x0 + .33, h + .38, z0 + .285 + i * .11), .007, 'rubber', n=6)
        k.box((x0 + .292, h + .18, z0 + .262 + i * .11), (x0 + .302, h + .20, z0 + .282 + i * .11), 'green', 0)


def post(k, x0, x1, h, z):
    """What one operator has: a board of keys, three screens, small monitors over the head, a lamp, a mug."""
    r = k.r
    keys(k, Face(k, (x0 + .22, h + .055, z), -QUARTER, 1.25), 1.10, .26, 18, 4)
    for s in (-1, 1):
        keys(k, Face(k, (x0 + .27, h + .055, z + s * .80), -QUARTER - s * .35, 1.25), .40, .24, 5, 3, .55)
    big = Face(k, (x1 - .26, h + .50, z), -QUARTER, .10)
    screen(k, big, 1.22, .66, 'plan')
    k.box((x1 - .25, h, z - .05), (x1 - .19, h + .30, z + .05), 'dark', .012)
    k.box((x1 - .36, h, z - .20), (x1 - .12, h + .02, z + .20), 'dark', .008)
    for s, kind in ((-1, 'list'), (1, 'cams')):
        F = Face(k, (x1 - .40, h + .45, z + s * .98), -QUARTER - s * .52, .10)
        screen(k, F, .66, .52, kind)
        k.box((x1 - .37, h, z + s * .99 - .035), (x1 - .31, h + .26, z + s * .99 + .035), 'dark', .010)
    k.area(big.p(0, 0, .03), big.looks(), 1.5, .5, SEA, 1.5, 165)
    # Over the head: three small monitors on a bar.
    x = X1 - 1.52
    k.box((x + .03, 2.58, z - .82), (x + .09, 2.64, z + .82), 'dark', .012)
    for s in (-.45, .45):
        k.box((x + .035, 2.60, z + s - .03), (x + .085, 3.24, z + s + .03), 'dark', .010)
    for i, kind in ((-1, 'graph'), (0, 'cams'), (1, 'list')):
        screen(k, Face(k, (x - .035 * abs(i), 2.42, z + i * .55), -QUARTER - i * .22, -.30), .46, .30, kind)
    # Things: a lamp on a bent arm, a mug, papers, a headset on its hook.
    a = z + 1.62
    k.tube((x0 + .62, h, a), (x0 + .62, h + .02, a), .075, 'dark', n=18)
    hose(k, [(x0 + .62, h + .02, a), (x0 + .70, h + .52, a), (x0 + .40, h + .62, a - .02), (x0 + .28, h + .40, a - .04)], .010, 'steel', 9)
    k.tube((x0 + .29, h + .43, a - .04), (x0 + .25, h + .34, a - .045), .026, 'ora', n=14, r2=.066)
    k.tube((x0 + .254, h + .349, a - .0446), (x0 + .2495, h + .338, a - .0452), .052, 'warm', n=14)
    k.spot((x0 + .245, h + .325, a - .046), (x0 + .20, h, a - .05), WARM, 1.1, angle=110, soft=.9, reach=2.2, air=.8, radius=.05)
    mug(k, x0 + .16, h, z - 1.42, r.choice(['ora', 'teal', 'white2']))
    for i in range(3):
        F = Face(k, (x0 + .30, h + .002 + i * .002, z + 1.30 + i * .02), -QUARTER, QUARTER - .001)
        F.box(-.105 + i * .02, .105 + i * .02, -.15, .15, -.001, .001 + i * .0006, ['linen', 'white2', 'pale'][i])


# ---- the table with the hall in light over it

def table(k):
    cx, cz, hx, hz, h = PLAN['table']
    r = k.r
    k.octa(cx, cz, hx - .26, hz - .26, .30, 0, .11, 'dark')
    k.loop(cx, cz, hx - .225, hz - .225, .30, .11, .155, .05, 'dim')
    k.octa(cx, cz, hx - .12, hz - .12, .34, .155, .60, 'upper')
    k.octa(cx, cz, hx, hz, .38, .60, h - .02, 'dark')
    k.loop(cx, cz, hx + .012, hz + .012, .38, h - .085, h - .055, .04, 'ora')
    k.octa(cx, cz, hx - .10, hz - .10, .34, h - .02, h - .004, 'dull')
    k.loop(cx, cz, hx - .035, hz - .035, .36, h - .02, h + .012, .045, 'cyan')
    # On each long side a board of keys and a small screen, louvres and lamps below.
    for s in (-1, 1):
        for x, kind in ((cx - .62, 'graph'), (cx + .62, 'list')):
            F = Face(k, (x, h - .02, cz + s * (hz + .055)), 0 if s > 0 else math.pi, .9)
            F.box(-.30, .30, -.10, .10, -.10, -.03, 'dark', .02)
            screen(k, F, .46, .16, kind)
        F = Face(k, (cx, h - .02, cz + s * (hz + .055)), 0 if s > 0 else math.pi, .9)
        keys(k, F, .50, .16, 8, 3, .5)
        z = cz + s * (hz - .12)
        for i in range(6):
            x = cx - 1.0 + i * .40
            a, b = sorted((z - s * .01, z + s * .012))
            k.box((x - .15, .26, a), (x + .15, .52, b), 'dark', .006)
            if i % 2:
                for j in range(4):
                    a, b = sorted((z, z + s * .020))
                    k.box((x - .12, .29 + j * .055, a), (x + .12, .315 + j * .055, b), 'steel', 0)
            else:
                a, b = sorted((z, z + s * .017))
                for j in range(3):
                    k.box((x - .09 + j * .07, .44, a), (x - .06 + j * .07, .47, b), r.choice(['green', 'cyan', 'amber']), 0)
    k.area((cx, h + .03, cz), (0, 1, 0), 2 * hx - .5, 2 * hz - .4, SEA, 3.2, 175)
    # The frame over it: lamps, four projectors, the rods it hangs on.
    y = 3.30
    k.loop(cx, cz, hx + .42, hz + .42, .50, y, y + .20, .24, 'dark', .02)
    k.loop(cx, cz, hx + .435, hz + .435, .50, y + .07, y + .11, .03, 'ora')
    k.loop(cx, cz, hx + .33, hz + .33, .47, y - .012, y + .01, .06, 'cold')
    for u in (-1, 1):
        for s in (-1, 1):
            x, z = cx + u * (hx + .02), cz + s * (hz + .02)
            k.tube((x, y + .10, z), (x, TOP + .02, z), .018, 'steel', n=8, caps=False)
            p, q = (x - u * .06, y - .02, z - s * .06), (x - u * .20, y - .22, z - s * .16)
            k.bar(p, q, .13, .13, 'dark', .02)
            q2 = tuple(b + (b - a) * .06 for a, b in zip(p, q))
            k.bar(q, q2, .085, .085, 'cyan', 0)
    k.area((cx, y - .03, cz), (0, -1, 0), 2 * hx + .3, 2 * hz + .3, ICE, 15, 125)
    k.area((cx, y + .24, cz), (0, 1, 0), 2 * hx + .5, 2 * hz + .5, ICE, 7, 165)
    k.cone((cx, y - .05, cz), (cx, 0, cz), ICE, 13, 110, reach=6)
    k.beam((cx - hx + .25, h, cz - hz + .2, cx + hx - .25, y - .1, cz + hz - .2), 0x4fbfe8, .075, soft=.45, foot=.7)


# ---- what stands in the middle of the floor

def chief(k):
    """The head of the shift: a desk of its own behind the table, its face to the window, two screens, a telephone."""
    x0, _, z0, x1, _, z1 = BODY['ctrl_chief']
    r, cz, h = k.r, (z0 + z1) / 2, .74
    for a, b in ((z0, z0 + .60), (z1 - .60, z1)):
        k.box((x0 + .16, 0, a + .05), (x1 - .07, .10, b - .05), 'dark', 0)
        k.box((x0 + .10, .10, a), (x1 - .03, h - .05, b), 'upper', .02)
        for j in range(3):
            k.box((x0 + .082, .13 + j * .185, a + .035), (x0 + .12, .30 + j * .185, b - .035), 'wall', .012)
            k.box((x0 + .064, .255 + j * .185, (a + b) / 2 - .08), (x0 + .09, .273 + j * .185, (a + b) / 2 + .08), 'ora', .004)
        for j in range(5):
            k.box((x1 - .04, .20 + j * .075, a + .09), (x1 - .022, .235 + j * .075, b - .09), 'black', 0)
    k.box((x1 - .17, .05, z0 + .58), (x1 - .07, h - .05, z1 - .58), 'dark', .012)
    k.box((x1 - .085, .20, cz - .50), (x1 - .062, .58, cz + .50), 'wall', .012)
    k.box((x0 - .02, h - .05, z0 - .03), (x1, h - .015, z1 + .03), 'dark', .012)
    k.box((x0 - .01, h - .015, z0 - .02), (x1 - .01, h, z1 + .02), 'upper', .008)
    k.box((x0 - .028, h - .042, z0 + .05), (x0 - .016, h - .020, z1 - .05), 'cyan', 0)
    # The raised back: toward the table it carries the name of the post.
    k.box((x1 - .21, h - .005, z0 + .06), (x1 + .01, 1.06, z1 - .06), 'dark', .02)
    k.box((x1 - .03, .80, cz - .66), (x1 + .024, .99, cz + .66), 'black', .008)
    k.box((x1 + .01, .82, cz - .64), (x1 + .030, .97, cz + .64), 'signb', 0)
    k.word('СТАРШИЙ СМЕНЫ', (x1 + .034, .895, cz), (1, 0, 0), .115, 1.18, '#0c1116')
    for s in (-1, 1):
        for j in range(4):
            c = cz + s * (.80 + j * .07)
            k.box((x1 + .004, .88, c - .012), (x1 + .018, .91, c + .012), r.choice(['green', 'cyan', 'amber']), 0)
    k.box((x1 - .23, 1.045, z0 + .04), (x1 + .02, 1.075, z1 - .04), 'upper', .008)
    k.box((x1 + .004, 1.050, z0 + .06), (x1 + .026, 1.070, z1 - .06), 'ora', 0)
    for s, kind in ((-1, 'plan'), (1, 'graph')):
        F = Face(k, (x1 - .17, 1.29, cz + s * .44), -QUARTER - s * .16, .10)
        screen(k, F, .74, .40, kind)
        k.box((x1 - .15, 1.06, cz + s * .44 - .03), (x1 - .10, 1.24, cz + s * .44 + .03), 'steel', .006)
        k.area(F.p(0, 0, .03), F.looks(), .7, .36, SEA, .7, 165)
    keys(k, Face(k, (x0 + .20, h + .045, cz), -QUARTER, 1.30), .78, .22, 13, 4)
    # The telephone of the house, a lamp, papers, a mug.
    k.box((x0 + .26, h, z0 + .20), (x0 + .50, h + .07, z0 + .46), 'red2', .02)
    k.box((x0 + .30, h + .07, z0 + .17), (x0 + .36, h + .115, z0 + .49), 'dark', .02)
    hose(k, [(x0 + .33, h + .08, z0 + .18), (x0 + .24, h + .01, z0 + .06), (x0 + .40, h + .02, z0 + .05), (x0 + .48, h + .03, z0 + .20)], .007, 'black', 7)
    a = z1 - .26
    k.tube((x0 + .50, h, a), (x0 + .50, h + .02, a), .070, 'dark', n=18)
    hose(k, [(x0 + .50, h + .02, a), (x0 + .56, h + .46, a), (x0 + .34, h + .56, a - .02), (x0 + .24, h + .37, a - .04)], .009, 'steel', 9)
    k.tube((x0 + .25, h + .40, a - .04), (x0 + .21, h + .31, a - .045), .026, 'ora', n=14, r2=.066)
    k.tube((x0 + .214, h + .319, a - .0446), (x0 + .2095, h + .308, a - .0452), .052, 'warm', n=14)
    k.spot((x0 + .205, h + .295, a - .046), (x0 + .17, h, a - .05), WARM, 1.1, angle=110, soft=.9, reach=2.2, air=.8, radius=.05)
    for i in range(3):
        Face(k, (x0 + .25, h + .002 + i * .002, z1 - .52 + i * .02), -QUARTER, QUARTER - .001).box(-.105 + i * .02, .105 + i * .02, -.15, .15, -.001, .001 + i * .0006, ['white2', 'linen', 'pale'][i])
    mug(k, x0 + .16, h, z0 + .60, 'white2')
    x0, _, z0, x1, _, z1 = BODY['ctrl_chair']
    chair(k, (x0 + x1) / 2, (z0 + z1) / 2, 'seat')


def pillar(k):
    """A column of the house in the middle of the room, hung with what must be at hand; the cables go up along it."""
    x0, _, z0, x1, _, z1 = BODY['ctrl_pillar']
    cx, cz, h, r = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, k.r
    k.octa(cx, cz, h - .012, h - .012, .20, 0, .30, 'dark', .015)
    k.octa(cx, cz, h - .006, h - .006, .20, .07, .23, 'hazard')
    k.octa(cx, cz, h - .07, h - .07, .19, .30, 2.42, 'upper', .012)
    k.octa(cx, cz, h - .10, h - .10, .19, .02, 2.58, 'dark', dens=.5)
    k.octa(cx, cz, h - .23, h - .23, .14, 2.5, TOP + .02, 'dark', dens=.5)
    k.octa(cx, cz, h - .02, h - .02, .20, 2.42, 2.60, 'dark', .015)
    k.loop(cx, cz, h - .006, h - .006, .20, 2.485, 2.525, .03, 'cold')
    k.octa(cx, cz, h - .20, h - .20, .14, 2.60, TOP + .02, 'dark', .015)
    k.loop(cx, cz, h - .17, h - .17, .15, 3.05, 3.13, .05, 'ora')
    d = h - .07
    side = lambda yaw: Face(k, (cx + math.sin(yaw) * d, 0, cz + math.cos(yaw) * d), yaw)
    for yaw in (0, QUARTER, math.pi, -QUARTER):
        q = side(yaw)
        k.area(q.p(0, 2.40, .10), tuple(a * .5 - (0, 1, 0)[i] for i, a in enumerate(q.looks())), .52 if yaw in (0, math.pi) else .05, .05 if yaw in (0, math.pi) else .52, ICE, 1.5, 150)
        q.box(-.27, .27, .36, .96, -.02, .010, 'wall', .008)
        q.box(-.27, .27, .985, 1.03, -.02, .016, 'ora', .005)
    # North, to the table: a screen, a shelf with a tablet.
    q = side(math.pi)
    screen(k, Face(k, q.p(0, 1.66, .045), math.pi), .46, .62, 'list')
    q.box(-.25, .25, 1.17, 1.20, -.01, .15, 'dark', .008)
    q.box(-.14, .10, 1.20, 1.212, .015, .135, 'black', .003)
    q.box(-.12, .08, 1.212, 1.215, .030, .120, 'cyan', 0)
    # East, to the window: the talk-back, its handset on a curled wire.
    q = side(QUARTER)
    q.box(-.17, .17, 1.24, 1.90, -.01, .07, 'yell', .02)
    q.box(-.12, .12, 1.62, 1.84, .06, .078, 'black', .006)
    for j in range(5):
        q.box(-.09, .09, 1.65 + j * .032, 1.663 + j * .032, .076, .082, 'steel', 0)
    for i in range(3):
        for j in range(3):
            q.box(.01 + i * .042, .04 + i * .042, 1.44 + j * .045, 1.473 + j * .045, .066, .082, 'white2', .003)
    q.box(-.13, -.055, 1.33, 1.58, .068, .12, 'dark', .02)
    k.box(q.p(.085, 1.33, .066), q.p(.115, 1.36, .084), 'red', 0)
    hose(k, [q.p(-.09, 1.34, .095), q.p(-.06, .98, .13), q.p(.10, 1.02, .12), q.p(.06, 1.25, .08)], .008, 'black', 9)
    # South: the fire post.
    q = side(0)
    q.box(-.22, .22, 1.10, 1.94, -.01, .13, 'red2', .02)
    q.box(-.17, .17, 1.28, 1.80, .12, .134, 'black', .006)
    k.tube(q.p(0, 1.31, .134), q.p(0, 1.63, .134), .062, 'red2', n=16)
    k.tube(q.p(0, 1.63, .134), q.p(0, 1.70, .134), .022, 'steel', n=10)
    q.box(-.05, .06, 1.69, 1.715, .115, .16, 'dark', .005)
    q.box(-.14, .14, 1.83, 1.89, .125, .138, 'signw', 0)
    k.word('ПОЖАР', q.p(0, 1.86, .141), (0, 0, 1), .048, .24, '#b3170c')
    # West: a cabinet of switches.
    q = side(-QUARTER)
    q.box(-.23, .23, 1.10, 1.96, -.01, .06, 'wall', .02)
    q.box(-.17, .17, 1.70, 1.86, .052, .066, 'black', .005)
    for i in range(4):
        q.box(-.13 + i * .07, -.10 + i * .07, 1.77, 1.80, .062, .072, ['green', 'green', 'amber', 'cyan'][i], 0)
    for i in range(6):
        for j in range(2):
            q.box(-.175 + i * .06, -.135 + i * .06, 1.30 + j * .17, 1.42 + j * .17, .052, .068, 'dark', .004)
            q.box(-.165 + i * .06, -.145 + i * .06, 1.35 + j * .17 + (.03 if (i + j) % 4 else -.01), 1.385 + j * .17 + (.03 if (i + j) % 4 else -.01), .066, .088, 'ora' if (i + j) % 4 else 'red2', .003)
    # The cables: up along the neck and away under the beams.
    for i in range(10):
        a = math.pi * 2 * (i + .3) / 10
        u, v = math.cos(a), math.sin(a)
        far = r.uniform(1.3, 2.1)
        P = [(cx + u * .40, 2.58, cz + v * .40), (cx + u * .43, 3.45, cz + v * .43), (cx + u * .50, 4.10, cz + v * .50), (cx + u * far, 4.02, cz + v * far), (cx + u * (far + .5), TOP + .02, cz + v * (far + .5))]
        hose(k, P, r.choice([.018, .024, .034]), r.choice(['rubber', 'rubber', 'ora', 'teal', 'dark']), 10)


def rest(k):
    """A place to sit under the name of the house: a sofa, a low table with a game of draughts left on it."""
    x0, _, z0, x1, h, z1 = BODY['ctrl_sofa']
    k.box((x0 + .06, 0, z0 + .12), (x1 - .06, .12, z1), 'dark', 0)
    k.box((x0 + .02, .12, z0 + .04), (x1 - .02, .30, z1 + .02), 'upper', .015)
    k.box((x0 + .10, .150, z0 + .028), (x1 - .10, .172, z0 + .05), 'back', 0)
    k.box((x0 + .10, .28, z1 - .16), (x1 - .10, .86, z1 + .02), 'dark', 0)
    n = 4
    for i in range(n):
        a, b = x0 + .15 + (x1 - x0 - .30) * i / n + .005, x0 + .15 + (x1 - x0 - .30) * (i + 1) / n - .005
        k.box((a, .29, z0), (b, .455, z1 - .20), 'seat', .05)
        k.obox(((a + b) / 2, .655, z1 - .135), (b - a, .47, .17), 'seat', rx=.14, cut=.05)
        k.box((a + .06, .445, z0 + .16), (b - .06, .462, z1 - .30), 'cloth', .008)
    for a, b in ((x0, x0 + .15), (x1 - .15, x1)):
        k.box((a, .12, z0 + .02), (b, .60, z1 + .02), 'dark', .035)
        k.box((a + .015, .59, z0 + .04), (b - .015, .625, z1 - .10), 'seat', .015)
    k.obox((x0 + .36, .585, z1 - .33), (.38, .34, .13), 'teal', rx=.30, rz=.10, cut=.05)
    x0, _, z0, x1, h, z1 = BODY['ctrl_low']
    cx, cz, hx, hz = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2
    k.octa(cx, cz, hx - .22, hz - .14, .10, 0, .05, 'dark')
    k.octa(cx, cz, hx - .30, hz - .20, .08, .05, h - .06, 'upper', .010)
    k.octa(cx, cz, hx, hz, .13, h - .06, h - .012, 'dark', .012)
    k.octa(cx, cz, hx - .035, hz - .035, .115, h - .012, h, 'board')
    x, z, q = cx - .12, cz, .042
    k.box((x - 3 * q - .02, h, z - 3 * q - .02), (x + 3 * q + .02, h + .012, z + 3 * q + .02), 'linen', .003)
    men = {(0, 0): 'white2', (0, 2): 'white2', (1, 1): 'white2', (1, 5): 'red2', (2, 2): 'white2', (3, 3): 'red2', (4, 4): 'red2', (5, 3): 'red2', (4, 0): 'red2'}
    for i in range(6):
        for j in range(6):
            if (i + j) % 2 == 0:
                k.box((x + (i - 3) * q, h + .010, z + (j - 3) * q), (x + (i - 2) * q, h + .0135, z + (j - 2) * q), 'dark', 0, faces=4)
                if (i, j) in men:
                    k.tube((x + (i - 2.5) * q, h + .013, z + (j - 2.5) * q), (x + (i - 2.5) * q, h + .023, z + (j - 2.5) * q), .016, men[i, j], n=14)
    mug(k, cx + .34, h, cz - .12, 'ora')
    mug(k, cx - .46, h, cz + .10, 'teal')
    k.box((cx + .22, h, cz + .04), (cx + .42, h + .055, cz + .20), 'linen', .012)
    k.box((cx + .235, h + .054, cz + .055), (cx + .405, h + .058, cz + .10), 'ora', 0)


def rail(k):
    """A railing at the way in: nobody walks in behind the operators' backs; a striped shield in its middle."""
    x0, _, z0, x1, h, z1 = BODY['ctrl_rail']
    z, n = (z0 + z1) / 2, 4
    at = [x0 + .05 + (x1 - x0 - .10) * i / (n - 1) for i in range(n)]
    for x in at:
        k.box((x - .075, 0, z - .075), (x + .075, .014, z + .075), 'dark', .004)
        k.box((x - .024, .01, z - .030), (x + .024, h - .06, z + .030), 'dark', .008)
    k.tube((x0 + .02, h - .045, z), (x1 - .02, h - .045, z), .030, 'yell', n=14)
    for x in (x0 + .02, x1 - .02):
        k.ball((x, h - .045, z), .031, 'yell', 12)
    k.tube((at[0], .52, z), (at[1], .52, z), .016, 'steel', n=8, caps=False)
    k.tube((at[2], .52, z), (at[3], .52, z), .016, 'steel', n=8, caps=False)
    a, b = at[1] + .02, at[2] - .02
    k.box((a, .26, z - .020), (b, .92, z + .020), 'dark', .012)
    for s in (-1, 1):
        p, q = sorted((z + s * .018, z + s * .025))
        k.box((a + .05, .31, p), (b - .05, .87, q), 'hazard', 0)
        p, q = sorted((z + s * .018, z + s * .029))
        k.box((a + .16, .47, p), (b - .16, .71, q), 'dark', .003)
        k.word('НЕ ШУМЕТЬ' if s < 0 else 'ВЫХОД', ((a + b) / 2, .59, z + s * .032), (0, 0, s), .10, .56, '#ffc04a', .5)


def hatches(k):
    """Hatches to the cables under the floor: a raised plate with cut corners, two handles, striped ends."""
    for x, z, w, d in ((-58.55, -34.35, .72, .44), (-60.35, -27.95, .62, .62), (-54.15, -27.75, .42, .74)):
        k.octa(x, z, w, d, .15, -.02, .009, 'dark')
        k.octa(x, z, w - .06, d - .06, .12, .0, .017, 'upper', .005)
        long = w > d
        for s in (-1, 1):
            c = (x + s * (w - .24), z) if long else (x, z + s * (d - .24))
            k.box((c[0] - .075, .012, c[1] - .055), (c[0] + .075, .0185, c[1] + .055), 'black', 0, faces=4)
            k.box((c[0] - .060, .016, c[1] - .010), (c[0] + .060, .030, c[1] + .010), 'steel', .004)
            if long:
                k.box((x + s * (w - .10) - .025, .012, z - d + .20), (x + s * (w - .10) + .025, .0195, z + d - .20), 'hazard', 0, faces=4)
            else:
                k.box((x - w + .20, .012, z + s * (d - .10) - .025), (x + w - .20, .0195, z + s * (d - .10) + .025), 'hazard', 0, faces=4)
            for u in (-1, 1):
                k.tube((x + s * (w - .17), .010, z + u * (d - .13)), (x + s * (w - .17), .022, z + u * (d - .13)), .014, 'steel', n=8)


# ---- the north wall: the plant's terminal, the map

def north(k):
    n = k.side('-z')
    x = PLAN['plant']
    k.bay(n, X0 - .2, -61.32, 'tall', None)
    k.rib(n, -61.18)
    k.bay(n, -61.04, x - .82, 'cabinet', 'cold', step=1.0)
    k.niche(n, x - .80, x + .80, 'cyan')
    k.area(n.p(x, 2.50, -.30), (0, -1, .1), 1.1, .06, ICE, 4, 150)
    a, b, y0, y1 = PLAN['map']
    # The case of the map: three plates of glass in a deep frame, a cabinet of machines under it.
    n.box(x + .82, -50.02, .90, LOW + .02, -.06, .24, 'dark', .02)
    n.box(a - .02, b + .02, y0 - .02, y1 + .02, -.10, -.05, 'black', 0)
    for t in (a - .06, a + (b - a) / 3, a + (b - a) * 2 / 3, b + .06):
        n.box(t - .035, t + .035, y0 - .08, y1 + .08, -.165, -.04, 'dark', .010)
    for p, q in ((y0 - .11, y0 - .02), (y1 + .02, y1 + .11)):
        n.box(a - .11, b + .11, p, q, -.18, -.04, 'dark', .012)
    n.box(a - .08, b + .08, y1 + .055, y1 + .080, -.187, -.17, 'ora', 0)
    k.area(n.p((a + b) / 2, (y0 + y1) / 2, -.12), (0, -.05, 1), b - a - .1, y1 - y0, SEA, 6.5, 170)
    x0, _, z0, x1, yb, z1 = BODY['ctrl_map']
    k.box((x0 + .05, 0, z0 - .2), (x1 - .05, .10, z1 - .06), 'dark', 0)
    k.box((x0, .10, z0 - .2), (x1, yb - .05, z1 - .02), 'upper', .02)
    k.box((x0 - .02, yb - .05, z0 - .2), (x1 + .02, yb, z1), 'dark', .015)
    m = 7
    for i in range(m):
        p, q = x0 + .03 + (x1 - x0 - .06) * i / m + .01, x0 + .03 + (x1 - x0 - .06) * (i + 1) / m - .01
        k.box((p, .14, z1 - .04), (q, yb - .09, z1 - .005), 'dark' if i % 2 else 'wall', .012)
        for j in range(6):
            k.box((p + .10, .20 + j * .05, z1 - .012), (q - .10, .222 + j * .05, z1 + .002), 'black' if i % 2 == 0 else 'steel', 0)
        for j in range(3):
            k.box((q - .30 + j * .07, yb - .19, z1 - .012), (q - .27 + j * .07, yb - .16, z1 + .003), k.r.choice(['cyan', 'green', 'amber', 'red'] if j == 2 else ['cyan', 'green']), 0)
    k.rib(n, -49.88)
    k.flat(n, -49.74, X1 + .2)
    # By the door: an extinguisher under a red lamp.
    k.tube((-49.05, .42, Z0 + .10), (-49.05, .92, Z0 + .10), .075, 'red2', n=18)
    k.ball((-49.05, .92, Z0 + .10), (.075, .05, .075), 'red2', 16)
    k.tube((-49.05, .95, Z0 + .10), (-49.05, 1.03, Z0 + .10), .022, 'steel', n=10)
    k.box((-49.12, 1.015, Z0 + .08), (-48.99, 1.04, Z0 + .13), 'dark', .006)
    hose(k, [(-49.03, 1.0, Z0 + .13), (-48.88, .98, Z0 + .16), (-48.92, .62, Z0 + .17), (-48.95, .55, Z0 + .15)], .012, 'rubber', 8)
    for y in (.50, .84):
        k.box((-49.15, y, Z0 - .02), (-48.95, y + .035, Z0 + .185), 'dark', .006)
    n.box(-49.13, -48.97, 1.72, 1.77, -.05, .02, 'red', 0)


# ---- the west wall: racks, tea, the board of the shift, the power cabinet

def west(k):
    w = k.side('-x')
    x0, _, z0, x1, y1, z1 = BODY['ctrl_racks']
    k.bay(w, Z0 - .2, z0 - .12, 'tall', None)
    racks(k, w)
    k.rib(w, z1 + .16)
    a, b = z1 + .30, -29.72
    k.bay(w, a, b, 'plain', 'warm')
    # Over the tea: a shelf of mugs and tins.
    w.box(a + .15, b - .15, 1.78, 1.81, -.24, .05, 'board', .006)
    w.box(a + .15, b - .15, 1.755, 1.78, -.245, -.225, 'ora', 0)
    for i in range(9):
        z = a + .35 + (b - a - .7) * i / 8
        if i % 4 == 3:
            k.tube(w.p(z, 1.81, -.11), w.p(z, 1.98, -.11), .055, ['teal', 'seat'][i > 4], n=16)
        else:
            mug(k, w.p(z, 0, -.12)[0], 1.81, z, k.r.choice(['ora', 'white2', 'teal', 'linen', 'dark']))
    k.area(w.p((a + b) / 2, 2.31, -.16), (.25, -1, 0), .05, b - a - .5, WARM, 7, 160)
    k.cone(w.p((a + b) / 2, 2.2, -.4), w.p((a + b) / 2, 0, -1.4), WARM, 6, 130, reach=5)
    k.rib(w, b + .14)
    a, b = b + .28, PLAN['power'][0] - .30
    k.bay(w, a, b, 'plain', 'cold')
    k.area(w.p((a + b) / 2, 2.31, -.14), (.2, -1, 0), .05, b - a - .4, COLD, 3.5, 150)
    k.lit(w, (a + b) / 2, 2.06, -.03, 1.9, .20, 'СМЕНА', 'signb')
    w.box(a + .22, b - .22, 1.14, 1.90, -.022, .05, 'dark', .010)
    w.box(a + .25, b - .25, 1.17, 1.87, -.027, .0, 'white2', 0)
    L = b - a - .5
    for j in range(1, 5):
        w.box(a + .25, b - .25, 1.17 + .14 * j, 1.176 + .14 * j, -.029, -.02, 'dark', 0)
    for t in (.24, .50, .76):
        w.box(a + .25 + L * t, a + .256 + L * t, 1.17, 1.87, -.029, -.02, 'dark', 0)
    for i in range(4):
        for j in range(4):
            if (i * 5 + j * 3) % 7 not in (2, 5):
                t, y = a + .25 + L * (.045 + .255 * i), 1.20 + .14 * j
                w.box(t, t + L * .15, y, y + .075, -.034, -.02, ['ora', 'teal', 'yell', 'pale', 'dark'][(i * 2 + j) % 5], 0)
    k.rib(w, PLAN['power'][0] - .16)
    power(k, w)


def racks(k, w):
    """Six racks of machines: drawers with lamps, loose cables to a tray over them."""
    r = k.r
    x0, _, z0, x1, y1, z1 = BODY['ctrl_racks']
    w.box(z0 - .14, z1 + .06, 0, LOW + .02, .1, .24, 'dark', 0)
    n = 6
    D = (z1 - z0) / n
    for i in range(n):
        a, b = z0 + D * i + .008, z0 + D * (i + 1) - .008
        k.box((x0 - .1, 0, a + .004), (x1 - .10, y1, b - .004), 'dark', 0)
        for p, q in ((a, a + .055), (b - .055, b)):
            k.box((x1 - .14, 0, p), (x1, y1, q), 'upper' if i % 3 else 'ora', .010)
        k.box((x1 - .14, 0, a + .056), (x1 - .01, .10, b - .056), 'dark', .006)
        k.box((x1 - .14, y1 - .09, a + .056), (x1 - .006, y1, b - .056), 'upper' if i % 3 else 'ora', .008)
        k.box((x1 - .012, y1 - .066, a + .14), (x1 + .002, y1 - .026, a + .40), 'cyan' if i != 4 else 'amber', 0)
        y = .115
        while y < y1 - .16:
            t = r.choice([.045, .09, .09, .135, .18])
            t = min(t, y1 - .10 - y)
            q, back = y + t - .007, r.random()
            if back < .13:
                y += t      # an empty place: one sees into the rack
                continue
            m = r.choice(['dark', 'dark', 'upper', 'steel', 'black'])
            d = x1 - .035 - r.uniform(0, .012)
            k.box((x1 - .14, y, a + .058), (d, q, b - .058), m, .004)
            lamps = r.randint(2, 6)
            for j in range(lamps):
                c = a + .11 + j * .045
                k.box((d - .004, y + t * .36, c), (d + .003, y + t * .36 + .016, c + .024), r.choice(['green', 'green', 'cyan', 'cyan', 'amber', 'blue']), 0)
            if t > .08:
                for j in range(r.randint(2, 4)):
                    c = b - .14 - j * .09
                    k.box((d - .004, y + .018, c - .035), (d + .002, q - .018, c + .035), 'black', 0)
            y += t
        for j in range(5):
            z = a + .16 + j * .13
            hose(k, [(x0 + .30 + j * .03, y1 - .02, z), (x0 + .32, y1 + .40, z + r.uniform(-.1, .1)), (x0 + .22, y1 + .30, z + r.uniform(-.3, .3)), (x0 + .16, LOW + .08, z + r.uniform(-.3, .3))], r.choice([.014, .018, .024]), r.choice(['rubber', 'ora', 'teal', 'rubber', 'dark']), 7)
    k.area((x1 + .02, 1.15, (z0 + z1) / 2), (1, 0, 0), z1 - z0 - .3, 1.9, (.30, .85, .95), .75, 170)
    k.head(w, z0 - .1, z1 + .02, 2.62, .30, None)
    w.box(z0 + .1, z1 - .1, 2.59, 2.625, -.24, -.19, 'dim', 0)
    k.area(w.p((z0 + z1) / 2, 2.57, -.34), (.55, -1, 0), .06, z1 - z0 - .5, ICE, 7, 150)


def power(k, w):
    """The power cabinet: yellow, three doors, a big switch, pipes to the ceiling."""
    a, b = PLAN['power']
    x0, x1, h = X0, X0 + .9, 2.1
    k.box((x0 - .1, 0, a + .02), (x1 - .04, .12, b - .02), 'dark', 0)
    k.box((x0 - .1, .12, a), (x1 - .03, h, b), 'dark', .02)
    n = 3
    for i in range(n):
        p, q = a + (b - a) * i / n + .02, a + (b - a) * (i + 1) / n - .02
        k.box((x1 - .06, .16, p), (x1, h - .05, q), 'yell', .025)
        k.box((x1 - .01, 1.62, p + .14), (x1 + .006, 1.90, q - .14), 'black', .006)
        for j in range(3):
            k.box((x1, 1.68 + j * .06, p + .19), (x1 + .009, 1.70 + j * .06, p + .19 + [.42, .30, .50][(i + j) % 3]), ['cyan', 'green', 'amber'][(i + j) % 3], 0)
        for j in range(5):
            k.slant(w, p + .16, q - .16, (.34 + j * .06, -.905), (.375 + j * .06, -.925), .006, 'dark', 0)
        k.box((x1 - .01, 1.02, q - .13), (x1 + .035, 1.30, q - .09), 'dark', .008)
        k.box((x1 - .004, 1.12, p + .12), (x1 + .004, 1.34, p + .34), 'hazard', 0)
    c = (a + b) / 2
    k.box((x1 - .01, .92, c - .14), (x1 + .02, 1.42, c + .12), 'dark', .012)
    k.bar((x1 + .03, 1.02, c - .01), (x1 + .10, 1.30, c - .01), .035, .035, 'red2', .008)
    k.tube((x1 + .10, 1.30, c - .09), (x1 + .10, 1.30, c + .07), .020, 'red2', n=12)
    k.box((x0 - .1, h, a + .06), (x1 - .12, h + .10, b - .06), 'dark', .02)
    for i in range(7):
        z = a + .28 + i * .41
        k.tube((x0 + .22, h + .08, z), (x0 + .22, LOW + .06, z), .055 if i % 2 else .04, 'steel' if i % 3 else 'ora', n=14, caps=False)
        k.tube((x0 + .22, h + .09, z), (x0 + .22, h + .15, z), .072 if i % 2 else .055, 'dark', n=14)
    w.box(a - .02, Z1 + .2, 0, LOW + .02, .05, .24, 'upper', 0)
    k.box((x1 - .03, h - .035, c - .06), (x1 + .012, h - .005, c + .06), 'red', 0)


# ---- the south wall: the chest, the bunk, radios, the name

def south(k):
    s, r = k.side('+z'), k.r
    k.flat(s, X0 - .2, -60.36)
    k.rib(s, -60.22)
    bunk(k, s, -60.06, -57.78)
    k.rib(s, -57.62)
    # Radios on their chargers, vests on hooks.
    a, b = -57.48, -54.30
    k.bay(s, a, b, 'plain', 'cold')
    k.area(s.p((a + b) / 2, 2.31, -.15), (0, -1, -.2), b - a - .4, .05, COLD, 4.5, 150)
    for j in range(2):
        y = 1.26 + j * .42
        s.box(a + .14, a + 1.50, y - .05, y, -.13, .05, 'dark', .008)
        s.box(a + .14, a + 1.50, y - .038, y - .012, -.136, -.12, 'ora', 0)
        for i in range(7):
            t = a + .23 + i * .185
            if (i + j * 3) % 5 == 3:
                s.box(t - .012, t + .012, y + .004, y + .016, -.09, -.06, 'red', 0)
                continue
            s.box(t - .034, t + .034, y, y + .16, -.095, -.045, 'black', .010)
            s.box(t - .022, t + .022, y + .095, y + .135, -.099, -.09, 'steel', 0)
            k.tube(s.p(t + .018, y + .16, -.07), s.p(t + .018, y + .27, -.07), .007, 'rubber', n=6)
            s.box(t - .022, t - .006, y + .06, y + .076, -.100, -.09, 'green', 0)
    k.tube(s.p(a + 1.66, 2.05, -.12), s.p(b - .12, 2.05, -.12), .014, 'steel', n=8)
    for i, m in enumerate(('yell', 'ora', None, 'yell', 'ora')):
        t = a + 1.86 + i * .27
        if m:
            vest(k, s, t, 2.03, m)
    s.box(a + 1.66, b - .12, 2.12, 2.15, -.26, .05, 'dark', .008)
    for i in range(4):
        x, _, z = s.p(a + 1.88 + i * .34, 0, -.13)
        helmet(k, x, 2.15, z, ['white2', 'yell', 'white2', 'ora'][i])
    k.rib(s, b + .14)
    # The name of the house: a pass between two peaks, light behind it.
    a, b = b + .28, -50.52
    k.bay(s, a, b, 'plain', None)
    c = (a + b) / 2
    s.box(a + .25, b - .25, 1.16, 2.18, -.02, .02, 'dark', .02)
    for p, q, m in (((c - .95, 1.30), (c - .38, 2.02), 'ora'), ((c - .38, 2.02), (c - .02, 1.50), 'ora'), ((c - .02, 1.50), (c + .30, 1.90), 'white2'), ((c + .30, 1.90), (c + .95, 1.30), 'white2')):
        k.bar(s.p(p[0], p[1], -.050), s.p(q[0], q[1], -.050), .10, .05, m, .006)
        k.bar(s.p(p[0], p[1], -.026), s.p(q[0], q[1], -.026), .15, .008, 'back', 0)
    k.word('ПЕРЕВАЛ', s.p(c, 1.235, -.028), s.inward(), .11, 1.7, '#a9dcf2', 1.3)
    k.area(s.p(c, 1.66, -.12), tuple(-v for v in s.inward()), 1.9, .7, ICE, 1.2, 170)
    k.rib(s, b + .14)
    k.bay(s, b + .28, X1 + .2, 'tall', None)


def vest(k, s, t, y, mat):
    """A bright vest without sleeves on a hook."""
    for q in (-.075, .075):
        k.bar(s.p(t + q * 1.3, y - .16, -.12), s.p(t + q * .55, y - .01, -.12), .07, .05, mat, .015)
    s.box(t - .115, t + .115, y - .62, y - .14, -.155, -.085, mat, .025)
    for v in (.30, .44):
        s.box(t - .118, t + .118, y - v - .022, y - v + .022, -.158, -.082, 'white2', 0)


def bunk(k, s, a, b):
    """A bed in the wall for the night shift: a mattress, a blanket pushed aside, a lamp, half a curtain."""
    y0, y1, deep = .44, 1.62, .92
    s.box(a, b, 0, .12, .04, .24, 'dark', 0)
    n = 3
    for i in range(n):
        p, q = a + (b - a) * i / n + .008, a + (b - a) * (i + 1) / n - .008
        s.box(p, q, .13, y0 - .05, .0, .24, 'upper', .015)
        s.box((p + q) / 2 - .11, (p + q) / 2 + .11, .29, .312, -.022, .01, 'ora', .005)
    s.box(a, b, y0 - .045, y0, -.03, deep, 'dark', .012)
    s.box(a, b, y0, y1, deep, deep + .04, 'board', 0)
    for i in range(5):
        s.box(a, b, y0 + .215 * (i + 1), y0 + .215 * (i + 1) + .012, deep - .004, deep + .01, 'dark', 0)
    for p, q in ((a - .04, a), (b, b + .04)):
        s.box(p, q, y0 - .05, y1 + .05, -.02, deep, 'upper', 0)
    s.box(a, b, y1, y1 + .05, .0, deep, 'upper', 0)
    # A frame with a soft edge round the mouth.
    s.box(a - .02, b + .02, y1 - .008, y1 + .10, -.05, .10, 'dark', .02)
    s.box(a + .03, b - .03, y0, y0 + .15, .05, deep - .02, 'linen', .05)
    s.box(a + .07, a + .50, y0 + .13, y0 + .26, .14, .72, 'white2', .055)
    s.box(b - 1.12, b - .10, y0 + .115, y0 + .215, .07, deep - .06, 'blanket', .045)
    s.box(b - 1.24, b - 1.04, y0 + .125, y0 + .265, .10, deep - .10, 'blanket', .055)
    # The reading lamp, a shelf with books, a photo.
    s.box(a + .10, a + .34, y1 - .10, y1 - .06, deep - .16, deep - .01, 'dark', .008)
    s.box(a + .12, a + .32, y1 - .106, y1 - .098, deep - .13, deep - .05, 'warm', 0)
    k.area(s.p(a + .22, y1 - .12, deep - .10), (0, -1, -.35), .22, .07, WARM, 4.2, 150)
    k.cone(s.p(a + .3, y1 - .15, .45), s.p(a + .5, y0, .3), WARM, 2.2, 140, reach=2.6)
    s.box(a + .62, a + 1.30, y0 + .72, y0 + .74, deep - .17, deep, 'dark', .004)
    for i, (m, h) in enumerate((('teal', .17), ('ora', .15), ('linen', .18), ('seat', .14))):
        s.box(a + .68 + i * .038, a + .712 + i * .038, y0 + .74, y0 + .74 + h, deep - .14, deep - .01, m, .003)
    s.box(a + 1.02, a + 1.18, y0 + .74, y0 + .86, deep - .05, deep - .035, 'white2', 0)
    s.box(a + 1.035, a + 1.165, y0 + .755, y0 + .845, deep - .054, deep - .045, 'teal', 0)
    # The curtain on its rail, drawn to the feet.
    k.tube(s.p(a + .02, y1 - .03, .02), s.p(b - .02, y1 - .03, .02), .010, 'steel', n=8)
    rows, cols = 7, 41
    P = [[s.p(b - .02 - .62 * i / (cols - 1), y1 - .04 - (y1 - y0 - .06) * j / (rows - 1), .02 + .032 * math.sin(i * .95) * (1 - .25 * j / rows)) for i in range(cols)] for j in range(rows)]
    k.sheet(P, 'teal')
    k.sheet([[(p[0], p[1], p[2] + .016) for p in reversed(row)] for row in P], 'teal')
    # Over it: shut lockers up to the low ceiling.
    for i in range(3):
        p, q = a + (b - a) * i / 3 + .008, a + (b - a) * (i + 1) / 3 - .008
        s.box(p, q, y1 + .115, 2.32, .0, .24, 'wall', .02)
        s.box(q - .10, q - .06, y1 + .17, y1 + .30, -.02, .01, 'ora', .005)
    s.box(a, b, 2.335, LOW + .02, .004, .24, 'upper', .02)


# ---- the floor

def floor(k):
    k.box((X0 - .3, -.45, Z0 - .3), (X1 + .3, -.32, Z1 + .3), 'dark', 0, dens=2)
    cx, cz, hx, hz, _ = PLAN['table']
    holes = [(-61.0, -36.3, -51.2, -35.94), (cx - .18, -35.90, cx + .18, cz - hz - .10)]
    xs = sorted({X0 - .26, X1 + .26, -59.6, -58.05, -54.55, -53.1, -51.2, -61.0, cx - .18, cx + .18, -49.6})
    zs = sorted({Z0 - .26, Z1 + .26, -38.6, -36.3, -35.94, -35.90, cz - hz - .10, -34.0, -30.1, -28.6, -27.1, -25.6, -24.1})
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            m, n = (a + b) / 2, (c + d) / 2
            if any(h[0] < m < h[2] and h[1] < n < h[3] for h in holes) or d - c < .05:
                continue
            k.box((a + .004, -.05, c + .004), (b - .004, 0, d - .004), 'plate', 0)
    for h in holes:
        k.channel(h, 'dim', 3, ICE)
    # Rubber behind the chairs, a painted edge round the table, a line from the door.
    x0, x1, z0, z1 = -52.75, -50.55, -35.2, -24.8
    k.octa((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, .35, -.02, .007, 'mat')
    n = 60
    for i in range(n):
        z = z0 + .42 + (z1 - z0 - .84) * i / (n - 1)
        k.box((x0 + .16, .004, z - .014), (x1 - .16, .0095, z + .014), 'dark', 0, faces=4)
    k.loop(cx, cz, hx + .62, hz + .62, .62, -.01, .0065, .06, 'yell')
    for q in (-37.55, -39.25):
        k.box((-53.2, -.01, q - .028), (X1 - .2, .0035, q + .028), 'line', 0, faces=4)
    for i in range(4):
        x = -52.6 + i * 1.1
        for q in (-37.55, -39.25):
            k.box((x - .09, -.01, q - .05), (x + .09, .012, q + .05), 'steel', .004)
            k.box((x - .05, .010, q - .022), (x + .05, .018, q + .022), 'cyan', 0)
    k.word('РЦ-1', (-54.6, .010, -38.4), 'T', .50, 1.6, '#7c8a94', yaw=90)


# ---- over the heads

def above(k):
    w, e, n, s = (k.side(q) for q in ('-x', '+x', '-z', '+z'))
    k.ring(n, X0 + RING - .02, X1 - EAST - .05)
    k.ring(s, X0 + RING - .02, X1 - EAST - .05)
    k.ring(w, Z0 - .2, Z1 + .2)
    for v, a, b in ((n, X0, X1), (s, X0, X1), (w, Z0, Z1)):
        v.box(a - .3, b + .3, LOW, TOP + .1, .24, .28, 'dark', 0, dens=.5)
        m = round((b - a) / 1.8)
        for i in range(m):
            p, q = a + (b - a) * i / m + .02, a + (b - a) * (i + 1) / m - .02
            v.box(p, q, 3.42, TOP, .06, .22, 'upper' if i % 3 else 'wall', .04)
    for v, a, b in ((n, X0 - .35, X1 + .35), (w, Z0 - .35, Z1 + .35), (e, Z0 - .35, PLAN['door'][0] - .02), (e, PLAN['door'][1] + .02, W0 - .02), (e, W1 + .02, Z1 + .35)):
        k.back(v, a, b)
    k.back(e, PLAN['door'][0] - .1, PLAN['door'][1] + .1, 2.62)
    k.back(e, W0 - .1, W1 + .1, -.05, SILL - .06)
    k.back(e, W0 - .1, W1 + .1, HEAD + .06)
    k.back(s, X0 - .35, X1 + .35, d=1.0)
    k.box((X0 - .3, TOP, Z0 - .3), (X1 + .3, TOP + .1, Z1 + .3), 'dark', 0, dens=5)
    # Beams, ducts, trays, two thick hoses over the posts.
    x0, x1 = X0 + RING - .3, X1 - EAST + .1
    for i in range(6):
        z = Z0 + 2.0 + i * 2.7
        k.box((x0, TOP - .30, z - .09), (x1, TOP + .02, z + .09), 'dark', .02)
        k.box((x0 + .3, TOP - .306, z - .035), (x1 - .3, TOP - .29, z + .035), 'upper', 0)
        if i in (0, 1, 4, 5):
            k.box((-57.6, TOP - .36, z - .05), (-55.0, TOP - .30, z + .05), 'dark', .012)
            k.box((-57.5, TOP - .375, z - .028), (-55.1, TOP - .355, z + .028), 'dim', 0)
            k.area((-56.3, TOP - .40, z), (0, -1, 0), 2.4, .06, ICE, 7, 165)
    k.run((-60.35, 3.92, Z0 - .2), (-60.35, 3.92, Z1 + .2), .20, 'steel', 1.9, 'ora', n=18)
    k.run((-59.85, 4.02, Z0 - .2), (-59.85, 4.02, Z1 + .2), .08, 'pale', 1.7, 'dark', n=12)
    k.run((-52.2, 3.98, Z0 - .2), (-52.2, 3.98, Z1 + .2), .10, 'steel', 1.7, 'dark', n=14)
    k.tray('x', -36.1, X0 + 1.2, x1, 3.60, .18, 5)
    k.tray('z', -53.4, Z0 + 1.6, Z1 - 1.6, 3.70, .14, 4)
    for j in range(2):
        P = [(-51.1 - j * .24, 3.95, -34.2), (-51.0 - j * .24, 3.35, -31.6), (-51.2 - j * .24, 3.45, -28.8), (-51.1 - j * .24, 3.98, -26.2)]
        hose(k, P, .085, 'yell', 16)
        for i in range(17):
            t = i / 16
            q = [list(p) for p in P]
            while len(q) > 1:
                q = [[a + (b - a) * t for a, b in zip(u, v)] for u, v in zip(q, q[1:])]
            k.ball(q[0], (.093, .093, .030), 'dark', 14)
    r = k.r
    for i in range(12):
        x, z = r.uniform(X0 + 1.8, X1 - 2.8), r.uniform(Z0 + 1.8, Z1 - 1.8)
        k.box((x - .02, TOP - .07, z - .02), (x + .02, TOP - .04, z + .02), r.choice(['red', 'cyan', 'red', 'amber']), 0)


def lamps(k):
    s, w = k.side('+z'), k.side('-x')
    k.down(s, -58.9, -1.1, WARM, 6, 'warm', angle=84)
    k.down(s, -55.0, -1.1, COLD, 7, 'cold', angle=84)
    k.down(s, -52.3, -1.1, WARM, 6, 'warm', angle=84)
    k.down(w, -24.6, -1.15, COLD, 8, 'cold', angle=84)
    n = k.side('-z')
    k.down(n, PLAN['plant'], -1.2, COLD, 10, 'cold', angle=80)
    k.down(n, -54.6, -1.2, COLD, 8, 'cold', angle=84)
    k.down(n, -51.4, -1.2, COLD, 9, 'cold', angle=88)


def main():
    k = Hard('control', 53, ROOM, {'wall': (.170, .187, .210), 'upper': (.086, .098, .115), 'plate': (.070, .076, .086), 'dark': (.036, .041, .050)})
    walk = grid(ROOM, 1.35, (1.65,), .5) + grid(ROOM, 2.3, (1.15,), .55)
    walk = [p for p in walk if not any(b[0] - .1 < p[0] < b[3] + .1 and p[1] < b[4] + .1 and b[2] - .1 < p[2] < b[5] + .1 for b in BODY.values())]
    walk += [(PLAN['seat_x'] + .05, 1.25, z) for z in PLAN['seats']]
    # From the stairs, their landing and the floor of the hall one looks up through the window and the door.
    walk += [(-46.6, 1.65, -38.4), (-46.2, 1.65, -37.0), (-46.0, -1.0, -32.0), (-44.0, -2.7, -26.0), (-40.0, -2.7, -30.0), (-34.0, -2.7, -40.0), (-24.0, -2.7, -24.0), (-12.0, -2.7, -44.0)]
    k.room('control', 46, sun=0, eyes=walk)
    floor(k)
    east(k)
    desk(k)
    for z in PLAN['seats']:
        chair(k, PLAN['seat_x'], z)
    table(k)
    chief(k)
    pillar(k)
    rest(k)
    rail(k)
    hatches(k)
    north(k)
    west(k)
    south(k)
    lamps(k)
    x0, z0, x1, z1, _ = PLAN['desk']
    flat = [[b[0], b[2], b[3], b[5]] for b in BODY.values()] + [[x0, z0, x1, z1], [X0, PLAN['power'][0], X0 + .9, PLAN['power'][1]], [-51.5, -32.7, -50.9, -32.1], [-51.5, -28.3, -50.9, -27.7]]
    k.specks(ROOM, flat, step=1.7)
    for p in ((PLAN['plant'], 1.45, Z0 + .34), (PLAN['plant'], .8, Z0 + .34), (X1 - .12, 1.23, PLAN['switch']), (X1 - .12, 1.45, PLAN['note']), (X0 + .55, 1.0, PLAN['tea']), (X0 + .55, 1.45, PLAN['tea']), (PLAN['chest'], .95, Z1 - .55), (PLAN['chest'], .4, Z1 - .60), (PLAN['seat_x'], .75, PLAN['seats'][0]), (PLAN['seat_x'], 1.2, PLAN['seats'][0]), (PLAN['seat_x'], .75, PLAN['seats'][1])):
        k.probe(p)
    k.room('over', 18, sun=0, eyes=walk)
    above(k)
    k.lift(UP)
    k.cull()
    if MODE == 'cull':
        return print(len(k.prims), 'parts are seen')
    k.pack(2048, 2048)
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(0, 0, 0), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
