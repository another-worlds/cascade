"""«Платформа»: a stop of the line «Кольцо 1» (city stage 8, ADR 0090).

    blender --background --factory-startup --python apps/mvp/models/make_perron.py -- [grey|draft|final|nocull]

After the Spaceport Station of Lorville (ПВ-050): dark frames with cut corners
at every door, glass with black and yellow feet between them, green daylight
through slats in the ceiling, orange lamps at the doors' feet, a yellow strip
to feel with the foot, words and numbers on the floor. Outside a gantry of
pipes hangs on rings round the track: a train comes in through them.

The same box stands at every stop of the line (perron.json, line.json): `body`
and `shut` are drawn only where nothing but the wall is behind it. The leaves
of the platform's doors are parts of their own: src/tram.mjs moves them with
the cars'. Metres, x along the platform, y 0 its floor, z 0 its edge, the line
at z -1.7. The station's halts are still built of make_stop.py.
Writes perron_parts.bin, perron_parts.json and perron_light.webp.
"""
import json
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from city import City, grid  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'perron.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
FINE = 1.5 if MODE == 'final' else 1
R = {q['id']: q for q in PLAN['rooms']}
B = R['platform']['box']
X0, _, _, X1, TOP, Z1 = B
DOORS, DW, DH, GLASS, RIBS = PLAN['doors'], PLAN['door_w'], PLAN['door_h'], PLAN['glass'], PLAN['ribs']
E0, E1, ET = R['exit']['box'][0], R['exit']['box'][3], R['exit']['box'][4]
SOFFIT = 4.72                    # the middle of the ribs under the ceiling
TEAL, FIRE, GOLD, DAY = 0x86ecea, 0xff7a2c, 0xffc880, 0xd6ecf2
DENS = 22 * FINE
LINE = 'Блок 7 · Порт|Ворота «Каскад»'

CAR = [(x, y, -1.7) for x in range(-16, 17, 2) for y in (1.65,)]
OUT = [(x, y, -1.7 - d) for x in range(-90, 91, 12) for y, d in ((1.65, 0), (10, 26), (-9, 22))] + [(x, 26, -60) for x in (-60, 0, 60)]
AWAY = [(x, 1.65, -1.7) for x in (-60, -40, -28, 24, 36, 56)]


def spans(a, c, solid):
    """The free lengths between solid pieces [(middle, half)]."""
    out, t = [], a
    for m, h in sorted(solid):
        if m - h > t + .05:
            out.append((t, min(c, m - h)))
        t = max(t, m + h)
    return out + ([(t, c)] if c > t + .05 else [])


# ---------------------------------------------------------------- the platform

def floor(k):
    """Dark plates; at the edge ramps before the doors and a yellow strip between them; the doors' numbers, words, hatching."""
    k.dens = 30 * FINE
    k.box((X0 - .3, -.5, .02), (X1 + .3, -.07, Z1 + .9), 'soot', 0, dens=2)
    k.plates([X0, -14.4, -10.2, -6.2, -2.1, 2.1, 6.2, 10.2, 14.4, X1], [.10, .92, 3.12, 4.30, 5.44])
    k.box((X0, -.06, .0), (X1, .004, .10), 'steel', .004)
    ramps = [(x, 1.22) for x in DOORS]
    for a, c in spans(X0, X1, ramps):
        k.box((a + .02, .0, .24), (c - .02, .010, .84), 'mustard', .004)
        for i in range(7):
            z = .275 + i * .078
            k.box((a + .04, .010, z), (c - .04, .024, z + .040), 'mustard', .006)
    g, o = k.ground(.002, '-z'), k.ground(.002, '+z')
    for i, x in enumerate(DOORS):
        k.box((x - 1.18, .0, .12), (x + 1.18, .010, .90), 'steel', .004)
        k.grating(x - 1.12, .16, x + 1.12, .86, .026, 'steel', 'x', pitch=.088, wide=.052, deep=.014, rib=.224)
        for s in (-1, 1):
            k.word(g, x + s * .60, -1.34, .22, 'ДВЕРИ', 'ink', dens=60)
        k.stripe(g, x - .03, x + .03, -1.26, -1.20, 'ink')
        k.hatch(g, x - 1.18, x + 1.18, -1.04, -.965, 'ink', .10)
        # The number in its frame.
        a, c, u, v = x - .74, x + .74, 1.60, 2.82
        for p, q, m, n in ((a, c, u, u + .045), (a, c, v - .045, v), (a, a + .045, u, v), (c - .045, c, u, v)):
            k.stripe(g, p, q, -n, -m, 'ink')
        k.word(g, x, -2.62, .82, str(i + 1), 'ink', wide=1.15, dens=50)
        k.stripe(g, x - .46, x + .46, -2.74, -2.69, 'ink')
        # Who goes in waits at the sides, who comes out has the middle.
        for s in (-1, 1):
            k.chevron(g, x + s * 1.02, -1.98, .26, 'mustard', 1)
            k.chevron(g, x + s * 1.02, -2.36, .26, 'mustard', 1)
            k.stripe(g, x + s * 1.30 - .025, x + s * 1.30 + .025, -2.90, -1.04, 'mustard')
    for a, c in spans(X0 + .4, X1 - .4, [(x, 1.62) for x in DOORS]):
        if c - a > 2:
            k.hatch(g, a + .1, c - .1, -2.62, -1.62, 'mustard', .46)
            for u in (1.56, 2.68):
                k.stripe(g, a, c, -u - .04, -u, 'mustard')
    k.stripe(g, X0 + .1, X1 - .1, -.955, -.915, 'mustard')
    # The yellow line between who waits and who walks.
    k.box((X0, .0, 3.12), (X1, .012, 3.22), 'mustard', .004)
    for a, c in spans(X0 + .3, X1 - .3, [(x, .5) for x in RIBS]):
        k.hatch(g, a, a + 1.6, -3.42, -3.31, 'ink', .20)
        k.hatch(g, c - 1.6, c, -3.42, -3.31, 'ink', .20)
    m = (E0 + E1) / 2
    k.word(o, -m, 4.62, .46, 'ВЫХОД', 'ink', dens=40)
    for i in range(2):
        k.chevron(o, -m, 5.26 + i * .24, .20, 'ink', 1)
    for x in (-6.2, 2.1):
        k.chevron(k.ground(.002, '+x'), -3.86, x, .34, 'mustard', 1)
        k.chevron(k.ground(.002, '+x'), -3.86, x + .38, .34, 'mustard', 1)
    # A channel along the wall's foot, light in it.
    k.box((X0, -.07, 5.44), (X1, -.05, 5.72), 'soot', 0)
    k.plates([X0, -8.3, 0, 8.3, X1], [5.72, Z1 + .5])
    for a, c in zip(RIBS, RIBS[1:]):
        k.grating(a + .02, 5.47, c - .02, 5.70, .0, 'steel', 'x', pitch=.056, wide=.030, deep=.03, rib=.42)
        k.box((a + .6, -.048, 5.575), (c - .6, -.040, 5.605), 'cold', 0)


def screen(k):
    """The frames of the doors, the glass between them, the beam with the motors over it all."""
    k.dens = 26 * FINE
    f = k.side(B, '-z')
    for i, x in enumerate(DOORS):
        k.gate(f, x - DW / 2, x + DW / 2, DH, corner=.30, jamb=.40, d0=-.52, d1=-.02, lit='cold')
        f.box(x - 1.36, x + 1.36, DH + .42, GLASS + .02, -.44, -.02, 'dark', .04)
        k.board(f, x, 2.965, 1.7, .32, 'ДВЕРЬ', 'c-name', d=-.50, tag=str(i + 1))
        for s in (-1, 1):
            e = x + s * 1.60
            f.box(e - .19, e + .19, 0, .15, -.86, -.50, 'dark', .04)
            f.box(e - .13, e + .13, .045, .10, -.872, -.84, 'amber', 0)
            k.area(f.p(e, .20, -.90), (0, -.62, 1), .30, .07, FIRE, 5.5)
            k.lamp((e, .5, 1.0), FIRE, 1.0, 2.6)
            f.box(x + s * 1.18 - .025, x + s * 1.18 + .025, 1.35, 2.05, -.535, -.50, 'signal', 0)
    for x in RIBS:
        f.box(x - .20, x + .20, 0, GLASS, -.36, .05, 'dark', .04)
        f.box(x - .21, x + .21, .30, 1.0, -.375, -.30, 'hazard', .01)
        for o in (-.15, .15):
            f.box(x + o - .016, x + o + .016, 1.10, GLASS - .1, -.372, -.35, 'mustard', .004)
        f.box(x - .022, x + .022, 1.5, 2.7, -.374, -.35, 'cold', 0)
    solid = [(x, 1.36) for x in DOORS] + [(x, .20) for x in RIBS]
    for a, c in spans(X0 - .1, X1 + .1, solid):
        if c - a < .4:
            f.box(a, c, 0, GLASS, -.20, .05, 'dark', 0)
            continue
        f.box(a, c, 0, .18, -.16, .04, 'dark', .02)
        # The foot of the pane: a black and grey barrier.
        f.box(a, c, .18, .66, -.06, .02, 'slate', .01)
        k.hatch(f, a + .04, c - .04, .22, .62, 'soot', .56, -.064)
        f.box(a, c, .66, .70, -.075, .025, 'steel', .008)
        for t, s in ((a, 1), (c, -1)):
            f.slab((t - s * .06, GLASS - .50), (t + s * .50, GLASS + .06), .13, -.12, .03, 'dark', .02)
            f.box(t - .03, t + .03, .7, GLASS, -.10, .03, 'dark', .01)
        f.tube((a + .1, 1.08, -.15), (c - .1, 1.08, -.15), .021, 'steel', n=10)
        for t in (a + .3, c - .3):
            f.box(t - .015, t + .015, 1.05, 1.08, -.15, .0, 'dark', .004)
    # The beam: motors, a yellow lip, the line's lamps.
    f.box(X0 - .3, X1 + .3, GLASS, GLASS + .56, -.52, .06, 'dark', .05)
    f.box(X0, X1, GLASS - .012, GLASS + .045, -.535, -.46, 'mustard', .008)
    for a, c in spans(X0 + .3, X1 - .3, [(x, 1.75) for x in DOORS] + [(x, .32) for x in RIBS]):
        if c - a > 1:
            k.lampline(f, a + .2, c - .2, GLASS + .29, 'signal', -.535, .035)
    for x in DOORS:
        k.board(f, x, GLASS + .30, 3.0, .40, '{stop}', 'c-way', sub=LINE, d=-.60, spill=(0xffe0a4, 6))
    f.box(X0 - .3, X1 + .3, GLASS + .5, TOP + .3, -.02, .05, 'soot', 0, dens=4)
    k.cladding(f, X0 - .1, X1 + .1, GLASS + .60, TOP + .2, [1.4, 1, 1.4, 1, 1.4, 1, 1.4, 1, 1.4], 1, ('slate', 'dark', 'wall', 'dark', 'slate', 'dark', 'wall', 'dark', 'slate'), -.16, .15)
    k.mains(f, X0, X1, GLASS + .82, [(.10, 'rust'), (.10, 'rust'), (.06, 'steel')], d=-.34, step=2.05)


def ribs(k):
    """The box's frames: up the wall, over the platform, down to the screen; a letter on each."""
    k.dens = 20 * FINE
    for i, x in enumerate(RIBS):
        k.box((x - .20, 0, 6.04), (x + .20, 3.16, Z1 + .3), 'dark', .04)
        k.box((x - .24, 0, 6.00), (x + .24, .34, Z1 + .3), 'slate', .04)
        k.box((x - .212, .42, 6.026), (x + .212, 1.02, 6.2), 'hazard', .01)
        k.bar((x, 2.98, 6.25), (x, SOFFIT, 4.58), .40, .42, 'dark', up=(0, .7, -.7), cut=.04, more=.08)
        k.bar((x, SOFFIT, 4.70), (x, SOFFIT, .10), .40, .44, 'dark', cut=.04)
        for o in (-.15, .15):
            k.box((x + o - .016, 1.12, 6.028), (x + o + .016, 3.02, 6.06), 'mustard', .004)
            k.bar((x + o, 2.98 - .152, 6.25 - .152), (x + o, SOFFIT - .150, 4.58 - .150), .032, .03, 'mustard', up=(0, .7, -.7), cut=.004, more=-.02)
            k.box((x + o - .016, SOFFIT - .232, .6), (x + o + .016, SOFFIT - .20, 4.50), 'mustard', .004)
        # The joint: a plate with bolts at the knee.
        for z, y in ((5.95, 3.10), (4.76, 4.30)):
            k.obox((x, y, z), (.46, .30, .10), 'slate', rx=-math.pi / 4, cut=.03)
        w = k.side([0, 0, 0, 0, 0, 6.04], '+z')
        k.word(w, x, 2.30, .30, 'АБВГД'[i], 'ink', -.004, dens=60)
        w.box(x - .13, x + .13, 2.20, 2.225, -.008, .0, 'ink', 0)


def seat(k, w, a, c, posters=()):
    """A row of yellow shells under a hood with a warm lamp, a picture or two over it."""
    k.shells(w, a, c, round((c - a) / .66), deep=.56, frame='pale')
    w.box(a - .14, c + .14, 2.44, 2.56, -.44, .1, 'dark', .03)
    w.box(a - .15, c + .15, 2.535, 2.575, -.455, -.40, 'mustard', .008)
    w.box(a + .05, c - .05, 2.425, 2.442, -.34, -.24, 'warm', 0)
    k.area(w.p((a + c) / 2, 2.41, -.29), (0, -1, -.10), c - a - .2, .09, GOLD, 13)
    k.spot(w.p((a + c) / 2, 2.40, -.30), w.p((a + c) / 2, 0, -.62), GOLD, 5, angle=110, radius=.2)
    for t in (a - .02, c + .02):
        w.box(t - .045, t + .045, 0, 2.46, -.10, .1, 'dark', .02)
        w.slab((t, 2.02), (t, 2.46), .06, -.40, -.06, 'dark', .015)
    m = [(a + c) / 2] if len(posters) == 1 else np.linspace(a, c, len(posters) * 2 + 1)[1::2]
    for t, (text, sub, tag) in zip(m, posters):
        k.board(w, float(t), 1.66, (c - a) / len(posters) - .40, 1.06, text, 'c-poster', sub=sub, d=-.05, tag=tag)


def duty(k, w):
    """The window of who runs the line: a warm booth behind the wall, screens, a chair, a jacket."""
    a, _, z0, c, high, z1 = PLAN['duty']
    D = z1 - z0
    w.box(a - .1, c + .1, 0, .02, .0, D, 'plate', 0)
    w.box(a - .1, c + .1, high, high + .12, .0, D, 'dark', 0)
    w.box(a - .2, a, 0, high + .1, .0, D, 'slate', 0)
    w.box(c, c + .2, 0, high + .1, .0, D, 'slate', 0)
    w.box(a - .2, c + .2, 0, high + .1, D, D + .1, 'slate', 0)
    # The counter before it, the frame with a yellow lip, a half open shutter.
    w.box(a, c, 0, .96, -.26, .06, 'dark', .04)
    k.cladding(w, a + .06, c - .06, .12, .88, [1, 1.6, 1], 1, ('mustard', 'slate', 'mustard'), -.285, .1, cut=.03)
    k.hatch(w, a + 1.02, c - 1.02, .18, .34, 'ink', .24, -.290)
    w.box(a - .06, c + .06, .96, 1.03, -.36, .30, 'steel', .02)
    w.box(a - .06, c + .06, .985, 1.012, -.372, -.34, 'mustard', .006)
    for t, s in ((a, 1), (c, -1)):
        w.box(t - .13, t + .13, 0, high + .16, -.14, .16, 'dark', .04)
        w.box(t + s * .13, t + s * .155, 1.1, high - .5, -.15, -.10, 'mustard', .004)
        w.slab((t + s * .02, high - .52), (t + s * .62, high + .08), .14, -.12, .14, 'dark', .02)
    w.box(a - .13, c + .13, high - .06, high + .16, -.18, .16, 'dark', .04)
    w.box(a, c, high - .30, high - .06, .02, .10, 'slate', .02)
    for i in range(3):
        w.box(a + .1, c - .1, high - .285 + i * .075, high - .245 + i * .075, .0, .04, 'steel', .006)
    k.board(w, (a + c) / 2, high + .40, 3.0, .36, 'ДЕЖУРНЫЙ', 'c-name', d=-.12, tag='train', spill=(0xffb43c, 4))
    # Inside: a desk of screens, a lamp, what hangs and stands there.
    w.box(a + .1, c - .1, .72, .78, D - .62, D, 'wall', .02)
    w.box(a + .1, c - .1, 0, .72, D - .50, D, 'dark', .02)
    q = k.side([0, 0, 0, 0, 0, z0 + D - .10], '+z')
    for t, y, u, v, m in ((a + .62, 1.42, .78, .52, 'cyan'), (a + 1.52, 1.48, .84, .64, 'window'), (a + 2.36, 1.40, .62, .46, 'amber')):
        q.box(t - u / 2 - .04, t + u / 2 + .04, y - v / 2 - .04, y + v / 2 + .04, -.10, .0, 'dark', .02)
        q.box(t - u / 2, t + u / 2, y - v / 2, y + v / 2, -.108, -.10, 'soot', 0)
        for j in range(5):
            e = y + v / 2 - .07 - j * (v - .1) / 5
            q.box(t - u / 2 + .05, t - u / 2 + .05 + (u - .1) * (.95 - .13 * ((j * 7 + round(t * 3)) % 5)), e - .014, e + .014, -.112, -.108, m, 0)
    for i in range(12):
        t = a + .5 + i * .16
        q.box(t - .05, t + .05, .79, .81, -.42 - .06 * (i % 2), -.36 - .06 * (i % 2), ('mustard', 'pale', 'rust')[i % 3], .006)
    x, _, z = w.p(a + 1.5, 0, .62)
    k.tube((x, .0, z), (x, .06, z), .24, 'dark', n=18, r2=.10)
    k.tube((x, .06, z), (x, .46, z), .035, 'steel', n=10)
    k.obox((x, .50, z), (.46, .08, .44), 'cloth', cut=.03)
    k.obox((x, .84, z - .22), (.42, .52, .07), 'cloth', rx=.12, cut=.03)
    k.jacket(k.side([a, 0, 0, a + .001, 0, 0], '-x'), z0 + 1.0, 1.95, 'rust', 'mustard', d=-.02)
    k.tube(w.p(c - .45, .78, D - .36), w.p(c - .45, .90, D - .36), .04, 'pale', n=14, r2=.046)
    w.box((a + c) / 2 - .9, (a + c) / 2 + .9, high - .05, high - .02, .55, .67, 'warm', 0)
    k.area(w.p((a + c) / 2, high - .08, .62), (0, -1, 0), 1.8, .14, GOLD, 9)
    k.area(w.p((a + c) / 2, 1.5, D - .25), (0, 0, -1), 2.2, .5, 0xffb070, 2.5)


def wall(k):
    """The long wall, bay by bay: seats and machines; the map and seats; seats and the duty window; a fire post and the way out."""
    k.dens = 24 * FINE
    w = k.side(B, '+z')
    duty_a, duty_c, duty_h = PLAN['duty'][0], PLAN['duty'][3], PLAN['duty'][4]
    for a, c, lo, hi in ((X0 - .3, duty_a - .15, -.1, TOP + .3), (duty_a - .15, duty_c + .15, duty_h + .1, TOP + .3), (duty_c + .15, E0 - .4, -.1, TOP + .3), (E0 - .4, E1 + .4, ET + .1, TOP + .3), (E1 + .4, X1 + .3, -.1, TOP + .3)):
        w.box(a, c, lo, hi, .42, .5, 'soot', 0, dens=3)
    h = .20
    bays = [(a + h, c - h) for a, c in zip(RIBS, RIBS[1:])]
    # What runs through every bay: the dark foot, a cold line over the panels, mains under the ceiling.
    for i, (a, c) in enumerate(bays):
        w.box(a, c, 3.30, 3.42, -.05, .3, 'dark', .02)
        w.box(a + .3, c - .3, 3.425, 3.44, .04, .10, 'cold', 0)
        k.area(w.p((a + c) / 2, 3.46, .02), (0, 1, .1), c - a - .7, .06, TEAL, 7)
        k.cladding(w, a, c, 3.46, TOP + .2, [1, 1.6, 1.6, 1], 1, ('slate', 'wall', 'wall', 'slate') if i % 2 else ('wall', 'slate', 'slate', 'wall'), .14, .25)
        k.mains(w, a - .1, c + .1, 4.56, [(.075, 'steel'), (.075, 'steel')], d=-.06, step=2.0)
    # 1: seats, two machines.
    a, c = bays[0]
    s0, s1 = PLAN['seats'][0]
    m = [t['box'] for t in PLAN['things'] if t['type'] == 'vending']
    k.cladding(w, a, s1 + .24, .1, 3.28, [1, 1, 1], [.8, 1.55, .85], ('dark', 'dark', 'dark', 'slate', 'wall', 'slate', 'slate', 'slate', 'slate'), .02, .3)
    seat(k, w, s0, s1, (('СМЕНА 2', 'ДОКИ · КРАНЫ', 'crane'), ('ВОДА', 'ЛЁД С ПОЯСА', 'water')))
    k.cladding(w, s1 + .28, c, 2.16, 3.28, [1, 1.2, 1], 1, ('slate', 'wall', 'slate'), .02, .3)
    w.box(s1 + .28, c, -.05, 2.14, .06, .3, 'dark', .02)
    for b, col, text in zip(m, ('rust', 'mustard'), ('ЕДА', 'ВОДА')):
        k.machine(b, '-z', col)
        k.area(((b[0] + b[3]) / 2, 1.35, b[2] - .12), (0, -.3, -1), 1.0, 1.1, 0xcfe6ff, 5)
    k.board(w, (m[0][0] + m[1][3]) / 2, 2.66, 2.5, .40, 'КРУГЛЫЕ СУТКИ', 'c-name', d=-.04)
    # 2: the map of the line under its own lamp; seats; the stop's name over both.
    a, c = bays[1]
    s0, s1 = PLAN['seats'][1]
    mx0, my0, mx1, my1 = PLAN['map']
    k.cladding(w, a, s0 - .22, .1, 2.60, [1], [.8, 1.6], ('dark', 'slate'), .02, .3)
    k.cladding(w, s0 - .18, c, .1, 2.60, [1, 1], [.8, 1.6], ('dark', 'dark', 'wall', 'slate'), .02, .3)
    w.box(a, c, 2.62, 3.28, .02, .3, 'dark', .03)
    w.box(mx0 - .13, mx1 + .13, my0 - .13, my1 + .13, -.044, .1, 'dark', .04)
    for y in (my0 - .115, my1 + .075):
        w.box(mx0 - .10, mx1 + .10, y, y + .04, -.062, .0, 'mustard', .006)
    w.box(mx0 - .2, mx1 + .2, 2.36, 2.44, -.30, .05, 'dark', .02)
    w.box(mx0, mx1, 2.348, 2.362, -.26, -.20, 'cold', 0)
    k.area(w.p((mx0 + mx1) / 2, 2.33, -.24), (0, -1, .35), mx1 - mx0, .05, DAY, 4)
    k.area(w.p((mx0 + mx1) / 2, (my0 + my1) / 2, -.12), (0, -.25, -1), mx1 - mx0, 1.0, 0xffd9a0, 5)
    seat(k, w, s0, s1, (('РАСКОЛ', 'ВИД ИЗ ОКНА · КОЛЬЦО 1', 'gate'),))
    k.board(w, (a + c) / 2, 2.95, 6.2, .54, '{stop}', 'c-name', d=-.06, tag='train', spill=(0xffb43c, 9))
    # 3: seats, the duty window.
    a, c = bays[2]
    s0, s1 = PLAN['seats'][2]
    k.cladding(w, a, duty_a - .15, .1, 3.28, [1, 1], [.8, 1.55, .85], ('dark', 'dark', 'slate', 'wall', 'slate', 'slate'), .02, .3)
    seat(k, w, s0, s1, (('КРАНЫ', 'РАБОТА ДЛЯ СМЕЛЫХ', 'crane'), ('ВОРОТА', 'ВЫХОД ПО ПРОПУСКАМ', 'gate')))
    k.cladding(w, duty_a - .13, duty_c + .13, duty_h + .22, 3.28, 1, 1, 'dark', .02, .3)
    k.cladding(w, duty_c + .15, c, .1, 3.28, 1, [.8, 1.55, .85], ('dark', 'slate', 'slate'), .02, .3)
    duty(k, w)
    # 4: a post with the fire hose, the way out, crates.
    a, c = bays[3]
    k.cladding(w, a, E0 - .48, .1, 3.28, [1, 1.3, 1], [.8, 1.55, .85], ('dark', 'dark', 'dark', 'slate', None, 'slate', 'slate', 'wall', 'slate'), .02, .3)
    p, q = a + (E0 - .48 - a) / 3.3 + .02, a + (E0 - .48 - a) * 2.3 / 3.3 - .02
    w.box(p, q, .90, 2.42, .26, .3, 'rust', 0)
    for u0, u1, v0, v1 in ((p, q, .88, .96), (p, q, 2.36, 2.44), (p, p + .06, .96, 2.36), (q - .06, q, .96, 2.36)):
        w.box(u0, u1, v0, v1, -.04, .28, 'rust', .012)
    x, y, z = w.p((p + q) / 2, 1.62, .10)
    k.wheel((x, y, z), 'z', .36, .16, 'rust', 6, 20)
    for i in range(4):
        r = .20 + i * .028
        n = 18
        for j in range(n):
            u, v = math.tau * j / n, math.tau * (j + 1) / n
            k.tube((x + math.cos(u) * r, y + math.sin(u) * r, z - .02), (x + math.cos(v) * r, y + math.sin(v) * r, z - .02), .016, 'sand', n=6, caps=False)
    w.box((p + q) / 2 - .30, (p + q) / 2 + .30, 2.28, 2.33, .02, .10, 'cold', 0)
    k.area(w.p((p + q) / 2, 2.26, .06), (0, -1, .1), .6, .06, DAY, 2.2)
    k.word(w, (p + q) / 2, 1.02, .13, '01', 'ink', .255, dens=70)
    k.gate(w, E0, E1, ET - .02, corner=.70, jamb=.44, d0=-.30, d1=.45, lit='warm')
    k.cladding(w, E0 - .46, E1 + .46, ET + .44, 3.28 + .72, [1, 2, 1], 1, ('slate', 'dark', 'slate'), .02, .12)
    k.board(w, (E0 + E1) / 2, 3.98, 3.5, .46, '{exit}', 'c-name', d=-.30, arrow='^', spill=(0xffb43c, 8))
    k.area(w.p((E0 + E1) / 2, ET - .1, -.12), (0, -1, -.2), 2.2, .1, 0xffd2a0, 9)
    k.cladding(w, E1 + .48, c, .1, 3.28, 1, [.8, 1.55, .85], ('dark', 'slate', 'slate'), .02, .3)
    x0, y0, z0, x1, y1, z1 = next(t['box'] for t in PLAN['things'] if t['type'] == 'crates')
    k.crate((x0, 0, z0 + .75), (x1 - .02, .80, z1 - .05), 'rust', 'dark')
    k.crate((x0 + .1, .80, z0 + .95), (x1 - .35, y1, z1 - .20), 'slate', 'mustard', .03)
    k.crate((x0 + .35, 0, z0), (x1 - .05, .62, z0 + .70), 'mustard', 'dark', .03)


def ends(k):
    """At one end the gate to the lookout, at the other a shut service gate with the stop's number."""
    k.dens = 22 * FINE
    L, W = k.side(B, '-x'), k.side(B, '+x')
    _, _, d0, _, dh, d1 = R['lookout_door']['box']
    for w in (L, W):
        for a, c, lo, hi in ((-.1, d0 - .3, -.1, TOP + .3), (d0 - .3, d1 + .3, dh + .1, TOP + .3), (d1 + .3, Z1 + .3, -.1, TOP + .3)):
            w.box(a, c, lo, hi, .40, .46, 'soot', 0, dens=3)
    k.gate(L, d0, d1, dh, corner=.55, jamb=.42, d0=-.30, d1=.42, lit='warm')
    k.board(L, (d0 + d1) / 2, 3.52, 2.5, .40, 'СМОТРОВАЯ', 'c-name', d=-.30, arrow='^', spill=(0xffb43c, 6))
    k.cladding(L, .55, d0 - .44, .1, TOP, 1, [.8, 1.6, .9, 1.2], ('dark', 'slate', 'wall', 'slate'), .02, .3)
    k.cladding(L, d1 + .44, 5.98, .1, TOP, 1, [.8, 1.6, .9, 1.2], ('dark', 'slate', 'wall', 'slate'), .02, .3)
    k.cladding(L, d0 - .42, d1 + .42, dh + .44, TOP, [1, 2, 1], [1, 1.1], ('dark', 'dark', 'dark', 'slate', 'wall', 'slate'), .02, .3)
    # The far end.
    k.cladding(W, .55, 1.35, .1, TOP, 1, [.8, 1.6, .9, 1.2], ('dark', 'slate', 'wall', 'slate'), .02, .3)
    a, c, h = 1.75, 4.05, 2.5
    k.gate(W, a, c, h, corner=.5, jamb=.36, d0=-.26, d1=.36, lit=None)
    for s, (u, v) in ((-1, (a, (a + c) / 2 - .02)), (1, ((a + c) / 2 + .02, c))):
        W.box(u, v, .04, h, .14, .22, 'mustard', .02)
        W.box(u + .16, v - .16, 1.30, 1.95, .10, .16, 'dark', .02)
        W.box(u + .20, v - .20, 1.35, 1.90, .092, .11, 'window', 0)
        k.hatch(W, u + .06, v - .06, .16, .46, 'soot', .30, .136)
        del s
    W.box((a + c) / 2 - .4, (a + c) / 2 + .4, 2.30, 2.36, .06, .12, 'red', 0)
    k.cladding(W, a - .38, c + .38, h + .40, TOP, [1, 2, 1], [1, 1.2], ('dark', 'dark', 'dark', 'slate', 'wall', 'slate'), .02, .3)
    k.word(W, (a + c) / 2, 3.86, .52, 'ПУТЬ 1', 'ink', .012, dens=40)
    k.board(W, (a + c) / 2, 3.22, 2.2, .32, 'ТОЛЬКО ПЕРСОНАЛ', 'c-name', d=-.26)
    k.cladding(W, 4.45, 5.98, .1, TOP, 1, [.8, 1.6, .9, 1.2], ('dark', 'slate', 'wall', 'slate'), .02, .3)


def ceiling(k):
    """Slabs, a duct, mains; two slatted wells of green daylight in every bay."""
    k.dens = 16 * FINE
    k.box((X0 - .3, TOP + .34, -.1), (X1 + .3, TOP + .40, Z1 + .6), 'soot', 0, dens=3)
    k.dens = 20 * FINE
    lit = []
    for i, (a, c) in enumerate(zip(RIBS, RIBS[1:])):
        a, c = a + .2, c - .2
        m = (a + c) / 2
        for p, q in ((a, m), (m, c)):
            k.box((p + .02, TOP + .16, 2.75), (q - .02, TOP + .3, 4.35), 'slate' if (i + (p > a)) % 2 else 'dark', .04)
            k.box((p + .02, TOP + .10, 4.40), (q - .02, TOP + .3, Z1 + .1), 'wall' if (i + (p > a)) % 2 else 'slate', .04)
        # The wells: a frame that leans, slats across it, the day behind them.
        u = k.slope((0, 4.42, .86), (0, 5.02, 2.42), (1, 0, 0))
        H = math.hypot(.60, 1.56)
        for p, q in ((a + .25, m - .22), (m + .22, c - .25)):
            t = (p + q) / 2
            u.box(p, q, 0, H, .26, .30, 'cold', 0)
            for v0, v1, s0, s1 in ((p - .13, q + .13, -.10, .02), (p - .13, q + .13, H - .02, H + .10), (p - .13, p + .02, 0, H), (q - .02, q + .13, 0, H)):
                u.box(v0, v1, s0, s1, -.05, .34, 'dark', .02)
            u.box(p - .10, q + .10, -.075, -.045, -.07, -.03, 'mustard', .004)
            u.box(p - .10, q + .10, H + .045, H + .075, -.07, -.03, 'mustard', .004)
            n = round((q - p) / .19)
            for j in range(1, n):
                v = p + (q - p) * j / n
                u.box(v - .014, v + .014, 0, H, .02, .24, 'dark', 0)
            u.box(p, q, H * .5 - .04, H * .5 + .04, -.01, .05, 'dark', .01)
            f = u.inward()
            k.area(u.p(t, H / 2, -.08), f, q - p - .1, H - .1, TEAL, 30)
            c0, c1 = u.p(t, H / 2, -.05), (t, 0, 2.55)
            k.spot(c0, c1, TEAL, 24, angle=74, soft=.6, radius=.5, air=.8)
            k.beam([p + .15, 0, 1.15, q - .15, 4.45, 2.35], TEAL, .050, slant=(0, .12), soft=.45, foot=.25)
            lit.append(t)
    # Two mains and a tray for the cables from end to end.
    for z, y, r, m in ((3.05, TOP - .02, .15, 'rust'), (3.42, TOP - .02, .15, 'rust')):
        k.tube((X0, y, z), (X1, y, z), r, m, n=18, caps=False)
        for x in np.arange(X0 + 1.2, X1, 2.75):
            k.tube((x - .05, y, z), (x + .05, y, z), r * 1.14, 'dark', n=18)
    k.box((X0, TOP - .10, 3.80), (X1, TOP - .06, 4.22), 'dark', 0)
    for z in (3.80, 4.20):
        k.box((X0, TOP - .10, z), (X1, TOP + .02, z + .025), 'dark', 0)
    for i in range(4):
        k.tube((X0, TOP - .035, 3.88 + i * .085), (X1, TOP - .035, 3.88 + i * .085), .026, ('rubber', 'steel', 'rust', 'rubber')[i], n=8, caps=False)
    # The boards that count down: a housing on two rods, a face to each end of the platform.
    for x in PLAN['boards']:
        k.box((x - .068, 2.97, 1.66), (x + .068, 3.57, 3.94), 'soot', .02)
        for y in (2.93, 3.565):
            k.box((x - .11, y, 1.62), (x + .11, y + .05, 3.98), 'mustard', .01)
        for z in (1.62, 3.93):
            k.box((x - .11, 2.93, z), (x + .11, 3.60, z + .05), 'mustard', .01)
        for z in (2.0, 3.6):
            k.box((x - .035, 3.60, z - .035), (x + .035, SOFFIT, z + .035), 'dark', .01)
        for s in (-1, 1):
            k.area((x + s * .16, 3.2, 2.8), (s, -.5, 0), 1.6, .4, 0xffa040, 3)
    # Grey light that is only in the bake: under the ceiling and along the wall shapes read by it.
    for a, c in zip(RIBS, RIBS[1:]):
        k.area(((a + c) / 2, 3.3, 3.6), (0, 1, 0), 6.5, 2.6, 0x7fc4c4, 6)
        k.area(((a + c) / 2, 2.6, 3.4), (0, -.25, 1), 6.0, 2.0, 0x9ad0d0, 5)


def platform(k):
    k.room('platform', DENS, eyes=k.eyes('platform') + k.eyes('lookout', 'exit', step=3) + CAR)
    floor(k)
    screen(k)
    ribs(k)
    wall(k)
    ends(k)
    ceiling(k)
    k.jet((-16.2, .0, .5), (.3, 1.9, .6), .12, .5, (.20, .34, .34), 1.0, speed=1.0)
    k.jet((8.9, .0, 5.6), (-.2, 1.7, -.3), .08, .42, (.20, .34, .34), .8, speed=1.2)


# ---------------------------------------------------------------- outside

def gantry(k):
    """Five rings round the track from the box's roof to its belly; on their far side a deck with mains, boxes, a lamp over each bay."""
    k.room('gantry', 11 * FINE, sun=1, eyes=k.eyes('platform', step=2.4) + k.eyes('lookout', step=2.2) + CAR + OUT + AWAY)
    ring = [(-.30, 5.24), (-3.40, 5.24), (-4.80, 3.84), (-4.80, -1.90), (-3.60, -3.10), (.34, -3.10), (.90, -1.20)]
    for x in RIBS:
        for i, ((z0, y0), (z1, y1)) in enumerate(zip(ring, ring[1:])):
            A = np.array((0, y1 - y0, z1 - z0)) / math.hypot(y1 - y0, z1 - z0)
            out = np.cross(A, (1, 0, 0))
            if out @ np.array((0, (y0 + y1) / 2 - 1.0, (z0 + z1) / 2 + 1.7)) < 0:
                out = -out
            p, q = np.array((x, y0, z0)), np.array((x, y1, z1))
            k.bar(p, q, .46, .40, 'dark' if i not in (1, 4) else 'slate', up=out, cut=.04, more=.07)
            for o in (-.17, .17):
                k.bar(p - out * .205 + (o, 0, 0), q - out * .205 + (o, 0, 0), .035, .03, 'mustard', up=out, cut=.004, more=-.03)
        for z, y, m in ((-4.575, 2.7, 'amber'), (-4.575, .2, 'amber'), (-1.7, 5.02, 'cold')):
            v = (.05, .30, .02) if m == 'amber' else (.05, .02, .55)
            k.box((x - v[0], y - v[1], z - v[2]), (x + v[0], y + v[1], z + v[2]), m, 0)
        k.box((x - .30, 3.62, -4.72), (x + .30, 4.06, -4.30), 'slate', .06)
        k.box((x - .25, -3.36, -2.6), (x + .25, -2.86, -.8), 'slate', .05)
    q = k.side([0, 0, -4.62, 0, 0, 0], '-z')
    a, c = RIBS[0], RIBS[-1]
    # The deck, its black and yellow side, the mains over it.
    k.box((a, -.50, -5.05), (c, -.36, -4.10), 'dark', .02)
    k.box((a, -.52, -4.12), (c, .06, -4.06), 'slate', .01)
    f = k.side([0, 0, -4.056, 0, 0, 0], '-z')
    for u, v in zip(RIBS, RIBS[1:]):
        k.hatch(f, u + .30, v - .30, -.46, .0, 'mustard', .62, -.004)
    k.mains(q, a, c, .16, [(.10, 'rust')] * 4, d=.0, step=2.05)
    for x, m in ((-13.9, 'teal'), (-10.4, 'slate'), (-2.6, 'teal'), (6.4, 'slate'), (13.4, 'teal')):
        q.box(x - .46, x + .46, .10, 1.16, -.26, .16, m, .05)
        q.box(x - .30, x + .30, .78, 1.02, -.275, -.24, 'dark', .02)
        q.box(x + .14, x + .24, .87, .93, -.285, -.26, 'amber', 0)
        q.box(x - .36, x + .36, .18, .30, -.272, -.24, 'hazard', 0)
    # The line's name before the pipes, where a passenger's eyes go through the glass.
    for t, text in ((2.9, 'КОЛЬЦО 1'), (-6.2, 'КОЛЬЦО 1'), (11.2, 'ПУТЬ 1')):
        q.box(t - 1.75, t + 1.75, .14, 1.02, -.30, -.22, 'soot', .02)
        k.word(q, t, .34, .48, text, 'ink', -.305, wide=1.0, dens=40)
    # Over the car: two chords with a zigzag, cables, a lamp in each bay that lights the mains.
    k.lattice((a, 3.86, -4.82), (c, 3.86, -4.82), .80, 'dark', bar=.12, step=1.38)
    k.ibeam((a, 5.02, -2.55), (c, 5.02, -2.55), .22, .34, 'dark')
    for u, v in zip(RIBS, RIBS[1:]):
        for z, y, s in ((-4.30, 4.52, .30), (-4.05, 4.78, .42)):
            k.cable((u, y, z), (v, y, z), s, .025)
        m = (u + v) / 2
        for t in (m - 2.0, m + 2.0):
            k.box((t - .32, 3.62, -4.86), (t + .32, 3.80, -4.40), 'dark', .03)
            k.box((t - .26, 3.60, -4.80), (t + .26, 3.625, -4.46), 'cold', 0)
            k.spot((t, 3.56, -4.62), (t, .4, -4.62), DAY, 26, angle=88, soft=.6, radius=.2, air=.6)
    k.box((a, -.34, -4.16), (c, -.30, -4.13), 'signal', 0)


def lookout(k):
    """The end of the platform under the open sky: a grate floor, yellow rails, three ribs with the sky between them, the drop."""
    x0, _, z0, x1, y1, z1 = b = R['lookout']['box']
    k.room('lookout', 16 * FINE, sun=1, eyes=k.eyes('lookout') + k.eyes('platform', step=5) + OUT[:24])
    k.grating(x0 + .1, .16, x1, 5.74, .0, 'slate', 'x', pitch=.105, wide=.032, deep=.05, rib=.62)
    k.box((x0, -.06, 5.74), (x1, .0, z1 + .2), 'plate', .01)
    for x in np.linspace(x0 + .2, x1 - .1, 5):
        k.box((x - .06, -.44, .10), (x + .06, -.06, z1), 'dark', .02)
    k.box((x0 - .55, -.46, -.02), (x1, .02, .14), 'dark', .02)
    k.box((x0 - .55, -.46, .14), (x0 - .02, .02, z1), 'dark', .02)
    f = k.side([0, 0, -.022, 0, 0, 0], '-z')
    f2 = k.side([0, 0, .142, 0, 0, 0], '+z')
    k.hatch(f, x0 + .1, x1 - .1, -.40, -.04, 'mustard', .52, -.004)
    del f2
    k.rail((x0 + .05, .0, .06), (x1 - .12, .0, .06), 'bars', step=1.6)
    k.rail((x0 + .05, .0, .06), (x0 + .05, .0, z1 - .1), 'bars', step=1.6)
    w = k.side(b, '+z')
    w.box(x0 - .1, x1 + .1, -.1, y1 + .6, .42, .5, 'soot', 0, dens=3)
    k.cladding(w, x0, x1, .1, y1 + .5, [1, 2.3, 2.3, 1], [.8, 2.0, 1.6], ('dark', 'dark', 'dark', 'dark', 'slate', 'wall', 'wall', 'slate', 'dark', 'slate', 'slate', 'dark'), .04, .3)
    k.word(w, (x0 + x1) / 2, 3.42, .74, 'РАСКОЛ', 'ink', .036, dens=36)
    k.word(w, (x0 + x1) / 2, 2.98, .22, 'ДО ДНА 1800 М', 'ink', .036, dens=50)
    s = next(t['box'] for t in PLAN['lookout'] if t['type'] == 'seats')
    k.shells(w, s[0], s[3], round((s[3] - s[0]) / .66), deep=.56, frame='pale')
    w.box(s[0] - .1, s[3] + .1, 2.44, 2.56, -.44, .1, 'dark', .03)
    w.box(s[0], s[3], 2.425, 2.442, -.34, -.24, 'warm', 0)
    k.area(w.p((s[0] + s[3]) / 2, 2.41, -.29), (0, -1, -.1), s[3] - s[0], .09, GOLD, 14)
    k.spot(w.p((s[0] + s[3]) / 2, 2.40, -.30), w.p((s[0] + s[3]) / 2, 0, -.8), GOLD, 7, angle=120, radius=.2)
    for x in (x0 + .2, (x0 + x1) / 2, x1 - .22):
        # A rib like the platform's: up from the edge, over, down the wall.
        k.box((x - .16, 0, .10), (x + .16, 3.0, .44), 'dark', .04)
        k.box((x - .17, .25, .09), (x + .17, .85, .45), 'hazard', .01)
        k.bar((x, 2.86, .27), (x, y1 + .22, 1.74), .32, .32, 'dark', up=(0, .7, -.7), cut=.03, more=.06)
        k.bar((x, y1 + .22, 1.62), (x, y1 + .22, z1 + .2), .32, .34, 'dark', cut=.03)
        for o in (-.12, .12):
            k.box((x + o - .015, .95, .44), (x + o + .015, 2.86, .455), 'mustard', .004)
            k.box((x + o - .015, y1 + .035, 1.8), (x + o + .015, y1 + .06, z1), 'mustard', .004)
    for z in (2.7, 4.2):
        k.ibeam((x0, y1 + .16, z), (x1, y1 + .16, z), .16, .24, 'mustard', edge='sand')
    # Two flood lamps under the yellow beams: the rail, the floor and who stands there are lit from the wall's side.
    for x in (x0 + 1.55, x1 - 1.75):
        p, to = (x, y1 - .20, 4.15), (x - .25, .25, 1.0)
        k.flood(p, to, .30, 'warm', stem=(x, y1 + .06, 4.2))
        k.spot((x, y1 - .26, 4.08), to, 0xffe6c4, 95, angle=104, soft=.7, radius=.2, air=.32)
    k.area(((x0 + x1) / 2, 2.5, 6.1), (0, -.22, -1), 5.6, 2.6, 0xe6c8a0, 14)
    k.area(((x0 + x1) / 2, 1.0, 3.2), (0, 1, 0), 5.0, 3.6, 0xd8b48a, 6)
    # The box's end wall from out here: plates round the gate, the line's number, the way back in under a lamp.
    e, (_, _, d0, _, dh, d1) = k.side(b, '+x'), R['lookout_door']['box']
    for t0, t1, v0, v1, rows, mats in ((.46, d0 - .44, .1, y1 + .3, [.8, 1.6, .9, 1.2], ('dark', 'wall', 'slate', 'dark')), (d1 + .44, z1 - .36, .1, y1 + .3, [.8, 1.6, .9, 1.2], ('dark', 'slate', 'wall', 'dark')), (d0 - .42, d1 + .42, dh + .44, y1 + .3, 1, 'slate')):
        k.cladding(e, t0, t1, v0, v1, 1, rows, mats, -.03, .035)
    t = (.46 + d0 - .44) / 2
    k.word(e, t, 1.72, .62, 'К1', 'ink', -.034, dens=36)
    k.stripe(e, t - .34, t + .34, 1.56, 1.60, 'mustard', -.034)
    e.box(t - .34, t + .34, 2.74, 2.82, -.10, .0, 'dark', .02)
    e.box(t - .30, t + .30, 2.728, 2.742, -.085, -.03, 'warm', 0)
    k.area(e.p(t, 2.71, -.10), (-.35, -1, 0), .6, .06, GOLD, 5)
    k.board(e, (d0 + d1) / 2, dh + .74, 2.3, .40, 'К ПОЕЗДАМ', 'c-name', d=-.10, tag='train', arrow='^', spill=(0xffb43c, 6))
    k.area((x0 + .8, 2.6, 2.6), (1, -.15, 0), 4.0, 2.4, 0xd8b48a, 9)
    # A pair of glasses on a post, to look at the far blocks.
    x = -22.9
    k.tube((x, 0, .52), (x, 1.18, .52), .055, 'steel', n=12, r2=.04)
    k.tube((x, 0, .52), (x, .05, .52), .18, 'dark', n=18)
    k.box((x - .20, 1.18, .32), (x + .20, 1.44, .66), 'mustard', .06)
    for s in (-.10, .10):
        k.tube((x + s, 1.32, .34), (x + s, 1.32, .14), .068, 'dark', n=16, r2=.082)
        k.tube((x + s, 1.32, .66), (x + s, 1.32, .74), .05, 'rubber', n=12)


def way_out(k):
    """The way on, and the shut door where the stop has nothing behind it."""
    x0, _, z0, x1, h, z1 = R['exit']['box']
    k.room('exit', 24 * FINE, eyes=k.eyes('exit', step=1.2) + k.eyes('platform', step=3))
    k.plates([x0, (x0 + x1) / 2, x1], [Z1 + .5, z1])
    for a, c in ((x0 - .06, x0 + .02), (x1 - .02, x1 + .06)):
        k.box((a, 0, 6.84), (c, h, z1), 'slate', .01)
    k.box((x0, h - .02, 6.84), (x1, h + .1, z1), 'dark', 0)
    k.area(((x0 + x1) / 2, 1.8, z1 + .1), (0, -.1, -1), 2.8, 2.2, 0xa8dcd4, 6)
    k.room('shut', 20 * FINE, eyes=k.eyes('platform', step=2.4) + CAR)
    w = k.side([0, 0, 0, 0, 0, 6.72], '+z')
    m = (x0 + x1) / 2
    for a, c in ((x0 - .02, m - .02), (m + .02, x1 + .02)):
        w.box(a, c, .03, h, .0, .10, 'mustard', .03)
        w.box(a + .26, c - .26, 1.25, 2.10, -.03, .02, 'dark', .03)
        w.box(a + .34, c - .34, 1.33, 2.02, -.04, -.02, 'window', 0)
        k.hatch(w, a + .10, c - .10, .18, .56, 'soot', .36, -.004)
        w.box(a + .06, c - .06, 2.44, 2.52, -.02, .02, 'dark', .01)
    w.box(m - .55, m + .55, 2.66, 2.74, -.05, .02, 'red', 0)


def hull(k):
    """What the cars, the ships and the far lookouts see: the box outside, its lamps, its roof with the wells."""
    k.room('hull', 7 * FINE, sun=1, eyes=OUT + CAR + AWAY)
    x0, y0, _, x1, y1, _ = PLAN['blocks'][0]
    k.box((x0, y0, .10), (x1, -.52, 7.0), 'dark', .06)
    k.box((-17.3, y1 - .06, .05), (x1, y1 + .02, 8.6), 'dark', .02)
    k.box((-17.5, 4.92, -.30), (x1, y1, .52), 'dark', .06)
    k.box((-17.5, 4.96, -.315), (x1, 5.04, -.28), 'mustard', .01)
    # The number on the end wall, big enough for a pilot.
    w = k.side([0, 0, 0, x1, 0, 0], '+x')
    w.box(.05, 8.6, -.6, y1 - .05, -.05, .3, 'slate', .05)
    k.cladding(w, .4, 6.6, -.3, y1 - .4, [1, 2.2, 1], [1, 2.4, 1], ('dark', 'slate', 'dark', 'slate', 'wall', 'slate', 'dark', 'slate', 'dark'), -.16, .2)
    k.word(w, 3.5, 1.1, 2.2, 'К1', 'ink', -.166, dens=14)
    k.hatch(w, .5, 6.5, -.2, .25, 'mustard', .7, -.166)
    # The front under the edge: panels, the line's yellow, lamps that light the beam.
    f = k.side([0, 0, .08, 0, 0, 0], '-z')
    n = 12
    for i in range(n):
        a, c = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        f.box(a + .03, c - .03, y0, -.60, -.0, .3, ('slate', 'dark', 'wall')[i % 3], .05)
        if i % 2:
            f.box(a + .7, c - .7, -1.02, -.94, -.02, .05, 'warm', 0)
    f.box(x0, x1, -.56, -.42, -.03, .1, 'mustard', .012)
    f.box(x0, x1, -.40, -.06, -.02, .1, 'dark', .02)
    for x in (-23.4, -12.4, -4.2, 4.2, 12.4):
        k.box((x - .30, y0 - .5, .15), (x + .30, y0, 7.0), 'dark', .05)
        k.tube((x, y0 - .4, 1.0), (x, y0 - 4.6, 5.6), .17, 'steel', n=14)
        k.tube((x, y0 - .55, 1.0), (x, y0 - .15, 1.0), .30, 'mustard', n=16)
    # The roof: lanterns over the wells, mains, a vent, lamps on the corners.
    for a, c in zip(RIBS, RIBS[1:]):
        m = (a + c) / 2
        for p, q in ((a + .5, m - .3), (m + .3, c - .5)):
            k.box((p, y1, .95), (q, y1 + .38, 2.45), 'slate', .10)
            k.box((p + .15, y1 + .385, 1.10), (q - .15, y1 + .40, 2.30), 'cold', 0)
        k.box((a - .2, y1, .3), (a + .2, y1 + .5, 8.0), 'dark', .06)
    for z, r in ((3.4, .22), (4.0, .22), (4.5, .12)):
        k.tube((-16.4, y1 + .5, z), (16.4, y1 + .5, z), r, 'rust', n=16)
    for x in (-12.0, 4.6):
        k.box((x - 1.5, y1, 5.3), (x + 1.5, y1 + 1.2, 7.4), 'slate', .12)
        k.box((x - 1.2, y1 + 1.2, 5.6), (x + 1.2, y1 + 1.24, 7.1), 'black', 0)
    for x in (x0, x1):
        k.box((x - .10, y1 - .04, .1), (x + .10, y1 + .22, .3), 'red', 0)
    # The rest of the box, back to the wall it hangs on.
    k.room('body', 4 * FINE, sun=1, eyes=OUT + AWAY)
    X, Y, Z, U, V, W = PLAN['body']
    # It leaves room for the duty booth: four pieces round it, one behind.
    a, _, _, c, high, deep = PLAN['duty']
    a, c, high, deep = a - .25, c + .25, high + .2, deep + .15
    for p, q in (((X, Y, 7.0), (a, V - .06, deep)), ((c, Y, 7.0), (U, V - .06, deep)), ((a, Y, 7.0), (c, -.02, deep)), ((a, high, 7.0), (c, V - .06, deep)), ((X, Y, deep), (U, V - .06, W))):
        k.box(p, q, 'slate', 0)
    k.box((X + 1, Y - 4.8, 3.6), (U - 1, Y, W), 'dark', .3)
    for i in range(6):
        x = X + 1.4 + (U - X - 2.8) * i / 5
        k.box((x - .4, Y - 5.1, 3.3), (x + .4, Y + .1, W), 'dark', .10)
        k.box((x - .35, Y, Z - .5), (x + .35, V + .35, W), 'dark', .10)
        k.box((x - .05, -.2, 6.98), (x + .05, 3.6, 7.0), 'amber', 0)
    for s, x in ((-1, X), (1, U)):
        for i in range(3):
            z = 7.4 + i * 2.4
            k.box((x - (.14 if s < 0 else 0), -.4, z), (x + (.14 if s > 0 else 0), 4.4, z + 2.1), ('wall', 'slate', 'dark')[i], .06)
        k.box((min(x, x + s * .18), 2.4, 7.6), (max(x, x + s * .18), 2.5, W - .8), 'warm', 0)
    k.box((X + 3, V, 9.0), (X + 9, V + 1.6, W - 1.5), 'dark', .14)
    k.tank(5.0, 11.2, V, V + 3.4, 1.3, 'rust')
    k.tank(8.4, 11.2, V, V + 3.4, 1.3, 'slate')


def leaves(k):
    """One pair of the platform's doors, shut, at the second doorway: dark frames, a green and yellow seam."""
    x = DOORS[1]
    f = k.side([0, 0, -.005, 0, 0, 0], '-z')
    for name, a, c, e in (('leaf-l', x - DW / 2, x, 1), ('leaf-r', x, x + DW / 2, -1)):
        k.room(name, 28 * FINE, eyes=[p for p in k.eyes('platform', step=2) + CAR if abs(p[0] - x) < 9])
        k.rooms[-1]['moving'] = True
        k.box((a, .01, -.045), (c, .16, -.005), 'dark', .008)
        k.box((a, DH - .12, -.045), (c, DH, -.005), 'dark', .008)
        s = c - .11 if e > 0 else a  # the seam's side
        o = a if e > 0 else c - .06
        k.box((o, .16, -.045), (o + .06, DH - .12, -.005), 'dark', .008)
        k.box((s, .16, -.047), (s + .11, DH - .12, -.003), 'teal', .008)
        n = 15
        for i in range(n):
            y = .20 + (DH - .36) * i / n
            u, v = s + .012, s + .098
            lean = .07 * e
            f.quad([(u, y - lean), (v, y + lean), (v, y + lean + .05), (u, y - lean + .05)] if f.right > 0 else [(v, y + lean), (u, y - lean), (u, y - lean + .05), (v, y + lean + .05)], 'sand', -.004 + .0)
        k.box((a + .06, .62, -.040), (c - .06, .66, -.010), 'steel', .004)
        k.box((min(o, s) + .10, .16, -.034), (max(o, s) - .02, .62, -.016), 'slate', 0)


def main():
    k = City('perron', 83, PLAN['rooms'], paint={'orange': (.78, .47, .020), 'cold': (.50, .90, .92), 'teal': (.040, .135, .115)}, glow={'cold': 9, 'warm': 12, 'amber': 14, 'signal': 7, 'cyan': 3, 'window': 1.0})
    platform(k)
    gantry(k)
    lookout(k)
    way_out(k)
    hull(k)
    leaves(k)
    for name in ('platform', 'lookout'):
        k.group = next(i for i, q in enumerate(k.rooms) if q['name'] == name)
        for x, y, z in grid(R[name]['box'], 2.2, (1.15,), .5):
            if not any(t['box'][0] - .04 < x < t['box'][3] + .04 and t['box'][2] - .04 < z < t['box'][5] + .04 and t['box'][4] > 1.1 for t in PLAN['things'] + PLAN['lookout']):
                k.probe((x, y, z))
    # Who is on duty stands in the booth's light.
    k.group = next(i for i, q in enumerate(k.rooms) if q['name'] == 'platform')
    for x in (5.5, 6.8):
        k.probe((x, 1.25, 7.12))
    if MODE != 'nocull':
        k.cull()
    k.pack(*{'grey': (2048, 2048), 'nocull': (2048, 2048)}.get(MODE, (4096, 2048)))
    # The wall the box hangs on, the beam before it.
    k.bake([[-120, -60, 8.7, 120, -1.4, 40], [-120, 5.9, 8.7, 120, 90, 40], [-120, -1.4, 8.7, -24.7, 5.9, 40], [17.9, -1.4, 8.7, 120, 5.9, 40], [-120, -2.45, -2.32, 120, -.80, -1.08]],
           samples={'grey': 64, 'nocull': 48, 'draft': 256}.get(MODE, 1200), sky=(.20, .172, .142), sun=1.6)
    k.write(HERE)


if __name__ == '__main__':
    main()
