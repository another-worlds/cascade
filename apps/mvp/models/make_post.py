"""The command room of the outpost «Рудный-7», built and lit by script in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_post.py -- [grey|draft|final]

One room 16 by 14 m full of things: bunks, racks, a workbench, a wall of
screens, the crate a gunman hides behind. The plan is post.json (the colliders
come from it too), the kit is dress.py and kit.py. Metres, x right, y up.
"""
import json
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'post.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in PLAN['rooms']}
PAINT = {'wall': (.30, .32, .335), 'pale': (.66, .65, .62), 'dark': (.055, .06, .068), 'plate': (.17, .175, .185), 'orange': (.60, .16, .03), 'teal': (.05, .14, .17),
         'cloth': (.22, .06, .02), 'blanket': (.06, .11, .15), 'grate': (.10, .105, .115)}


def cmd(k):
    b, _, w = k.lined('cmd', 'x', {'-x': ('plain', 'plain', 'plain', 'panel'), '+x': ('plain', 'plain', 'panel'), '-z': ('plain', 'plain', 'cabinet', 'plain'), '+z': ('panel', 'pipes', 'panel', 'vent')},
                      ('cold', 'warm', 'cold'), near=('cmd_door',), step=3.6, side=.6, dens=18, power=2.2)
    # The wall of screens over the console: the mine's shafts, the field, the pumps.
    v = w['-z']
    for i in range(4):
        t = -5.9 + i * 1.24
        k.screen(v, t, t + 1.12, 1.42, 2.16, -.14)
    v.box(-6.1, -.9, 1.3, 1.36, -.24, -.02, 'dark', .01)
    v.box(-6.1, -.9, 2.22, 2.3, -.3, -.02, 'dark', .01)
    v.box(-5.9, -1.1, 2.18, 2.22, -.26, -.16, 'warm', 0)
    # Mains and cable trays under the ceiling, a hoist beam from the door to the racks.
    for z, y, rr, m in ((-20.6, 3.05, .11, 'orange'), (-20.3, 3.15, .07, 'steel'), (-11.0, 3.05, .13, 'teal'), (-10.6, 3.12, .08, 'brass')):
        k.tube((b[0] + .1, y, z), (b[3] - .1, y, z), rr, m, n=14, caps=False)
        for x in (-6, -2, 2, 6):
            k.box((x - .05, y - rr - .04, z - rr - .04), (x + .05, y + rr + .04, z + rr + .04), 'dark', .01)
    k.box((-.12, 3.0, b[2] + .5), (.12, 3.2, b[5] - .4), 'orange', .02)
    k.sign(w['+z'], 0, 2.98, -.3, 2.6, .34, 'ШЛЮЗ · ДВОР', 'door')
    k.sign(w['-x'], -11, 2.7, -.1, 1.7, .3, 'СМЕНА 7', 'door')
    # The back of the lockers, toward the workbench: plates, a tray of cables, a line of light.
    for i in range(4):
        z = -19.75 + i * 1.5
        k.box((4.38, .1, z), (4.46, 1.0, z + 1.42), 'wall', .02)
        k.box((4.38, 1.05, z), (4.44 + .03 * (i % 2), 2.0, z + 1.42), 'pale' if i % 2 else 'wall', .02)
        k.box((4.44, 1.3, z + .2), (4.5, 1.7, z + .7), 'dark', .01)
        k.box((4.5, 1.38, z + .28), (4.505, 1.6, z + .62), 'cyan' if i % 2 else 'amber', 0)
    k.box((4.38, 2.02, -19.8), (4.62, 2.1, -13.8), 'dark', .01)
    k.box((4.5, 1.99, -19.6), (4.58, 2.02, -14), 'warm', 0)
    for i, m in enumerate(('orange', 'steel', 'teal')):
        k.tube((4.44 + i * .06, 2.14, -19.8), (4.44 + i * .06, 2.14, -13.8), .025, m, n=8)
    k.lamp((5.4, 2.0, -16.6), 0xffd9ae, 6, 6)
    k.bay_paint(-3.9, -17.1, 1.3, -14.4)
    for p, c, q in (((-3.4, 2.7, -20.4), 0xdfeaff, 12), ((5.8, 2.7, -16), 0xffd9ae, 12), ((-5.4, 2.7, -14), 0xffd9ae, 11), ((.6, 2.7, -11.4), 0xeaf2ff, 14)):
        k.lamp(p, c, q, 8)


def cmd_door(k):
    k.room('cmd_door', 14, eyes=k.eyes('cmd_door', step=1.2) + k.eyes('cmd', step=3) + [(x, 1.65, z) for x in (-1.6, 0, 1.6) for z in (-6, -4)])
    d = R['cmd_door']['box']
    k.floor(d, 'z', 0)
    k.box((d[0] - .2, d[4], d[2]), (d[3] + .2, d[4] + .1, d[5]), 'dark', 0)
    for z, m in ((d[2] + .3, 'cold'), (d[5] - .3, 'amber')):
        k.portal('z', z, d[0], d[3], d[4], .5, strip=m)
    for s, c in ((-1, d[0]), (1, d[3])):
        k.box((min(c, c + s * .3), 0, d[2] + .5), (max(c, c + s * .3), d[4], d[5] - .5), 'wall', .02)


def main():
    k = Dress('post', 53, PLAN['rooms'], PAINT)
    cmd(k)
    cmd_door(k)
    k.furnish(PLAN['things'])
    k.cull()
    k.pack(2048, 1024)
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(0, 0, 0), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
