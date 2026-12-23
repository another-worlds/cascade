"""The station's stop of the line «Виток», built and lit in Blender (stage 11).

    blender --background --factory-startup --python apps/mvp/models/make_halt.py -- [grey|draft|final]

The platform of make_stop.py in the station's colours, inside the cargo
district: no lookout and no sky, a tunnel before the glass (src/ring-track.mjs
draws it). The doors' leaves made here serve the quarter's platforms too.
Metres of stop.json: x along the platform, y 0 its floor, z 0 its edge.
"""
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_stop as S  # noqa: E402
from dress import Dress, grid  # noqa: E402

MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
S.PLAN = {**S.PLAN, 'rooms': [q for q in S.PLAN['rooms'] if not q['id'].startswith('lookout')]}
S.R = {q['id']: q for q in S.PLAN['rooms']}
PAINT = {
    'wall': (.128, .142, .162), 'pale': (.300, .315, .325), 'dark': (.034, .038, .046), 'plate': (.056, .060, .066), 'concrete': (.150, .156, .165), 'teal': (.026, .066, .125),
    'warm': (1, .66, .34), 'cold': (.68, .87, 1),
}


def way_out(k):
    d = S.R['exit']['box']
    k.room('exit', 15, eyes=k.eyes('exit', step=1.2) + k.eyes('platform', step=3))
    k.floor(d, 'z', 0)
    k.portal('z', 6.75, d[0], d[3], d[4], .7, strip='amber')
    k.box((d[0] - .3, d[4], d[2]), (d[3] + .3, d[4] + .1, d[5]), 'dark', 0)


def hull(k):
    """What is seen from a car: the platform's side under its edge, its ends."""
    k.room('hull', 7, eyes=S.CAR + [(x, 1.65, -1.7) for x in (-40, -32, -25, 25, 32, 40)])
    n = 12
    for i in range(n):
        a, c = -17.6 + 35.2 * i / n, -17.6 + 35.2 * (i + 1) / n
        k.box((a + .02, -1.2, .0), (c - .02, -.62, .1), 'wall' if i % 3 else 'pale', .03)
        if i % 2:
            k.box((a + .6, -1.27, .2), (c - .6, -1.22, .34), 'warm', 0)
    k.box((-17.6, -.58, -.02), (17.6, -.46, .06), 'orange', .01)
    k.box((-17.6, -.40, -.01), (17.6, -.06, .05), 'dark', .02)
    k.box((-17.6, -3.6, .3), (17.6, -1.2, .4), 'dark', 0)
    for s in (-1, 1):
        a, c = sorted((s * 17.32, s * 17.75))
        k.box((a, -3.6, .0), (c, 5.5, 1.2), 'dark', .05)
        k.box((min(s * 17.4, s * 17.66), .4, -.03), (max(s * 17.4, s * 17.66), 3.4, .02), 'hazard', 0)


def main():
    k = Dress('halt', 37, S.PLAN['rooms'], paint=PAINT, glow=S.GLOW, pools=True)
    S.platform(k, lookout=False, line='Виток')
    way_out(k)
    hull(k)
    S.leaves(k)
    k.group = 0
    for x, y, z in grid(S.R['platform']['box'], 2.2, (1.15,), .5):
        if not any(t['box'][0] - .04 < x < t['box'][3] + .04 and t['box'][2] - .04 < z < t['box'][5] + .04 and t['box'][4] > 1.1 for t in S.PLAN['things']):
            k.probe((x, y, z))
    # The lamps of the tunnel, beyond the glass.
    for x in range(-32, 33, 8):
        k.area((x, 3.4, -5.6), (0, -.4, 1), 1.6, .3, 0xffb46a if (x // 8) % 3 else 0xb4dcff, 26)
    k.cull()
    k.pack(2048, 1024)
    k.bake([[-60, -8, -6.4, 60, 9, -6.2], [-60, 5.6, -6.2, 60, 6, 7], [-60, -8, -6.2, 60, -4, 0]], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(0, 0, 0), sun=0)
    k.write(HERE)


main()
