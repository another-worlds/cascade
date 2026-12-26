"""rudny-plan.json: the mine «Рудный-7» as boxes and points in metres of the game, for whoever builds it.

    python rudny_plan.py

x east, y up, z south (the game's axes; the drawings use x, -z, y). `fixed` does not change any more; `way_in`, `top` and `streets` are proposals.
"""
import json
import math
import os

import town_data as D
import town_top as U

HERE = os.path.dirname(os.path.abspath(__file__))
r = lambda v: round(v, 2)
NAMES = {'A': 'А', 'B': 'Б', 'C': 'В'}
RIBS = (-40, -31.4, -16.6, -3.6, 19.5, 31.5, 43.5, 59.3, 63.8)


def rib(x):
    """The inner line of a rib, north half, from the crown down: distance from the middle line, height. The south half is its mirror."""
    g, zt, zb = D.girth(x), D.top(x), D.low(x)
    w, c, out = D.WIDE / 2 * g, zb + (zt - zb) * .42, []
    for i in range(9):
        a = i * 2.3 / 8
        s, q = math.sin(a), math.cos(a)
        y, z = w * abs(s) ** .86, c + (zt - c) * q if q > 0 else c + (c - zb) * max(-1, q * 1.25)
        L = math.hypot(y, z - c)
        out.append([r(y * (1 - 1.7 / L)), r(c + (z - c) * (1 - 1.7 / L))])
    return out


def sections(step=10):
    n = int((D.X1 - D.X0) / step)
    return [{'x': r(x), 'half_width': r(D.WIDE * D.girth(x) / 2), 'floor': r(D.low(x)), 'roof': r(D.top(x))} for x in (D.X0 + i * step for i in range(n + 1))]


def fixed():
    return {
        'cave': {'x': [D.X0, D.X1], 'z': -D.YC, 'wide': D.WIDE, 'high': D.HIGH, 'floor': r(D.FLOOR), 'crown': r(D.CROWN), 'sections': sections()},
        'shaft': {'x': D.SHAFT[0], 'z': -D.SHAFT[1], 'round': 5.8, 'stops': list(D.STOPS), 'first_stop': 'the hall of the cage, street Б'},
        'streets': {NAMES[k]: v for k, v in D.TIERS.items()},
        'hole': {'x': D.HOLE[0], 'z': -D.HOLE[1], 'radius': D.HOLE[2], 'lid_y': -9.0, 'opening_for_the_lift': {'x': U.DISC[0], 'z': U.DISC[1], 'radius': 4.7}},
        'locks': [{'id': k, 'name': nm, 'min': [x0, z, -(D.YC + 4)], 'max': [x1, r(z + h), -(D.YC - 4)]} for k, _, x0, x1, z, row, h, nm, *_ in D.ROOMS if k in ('lock_w', 'lock_e')],
        'hall_of_the_cage': {'x': [1.4, 14.6], 'z': [-(D.YC + 6.4), -(D.YC - 6.4)], 'y': D.TIERS['B'], 'about': 'an eight-sided landing round the shaft, 6.9 m from its middle to a corner'},
        'yard': 'walls, docks, headframe, module, tanks and the road stay by mvp-places.json and mvp-region-places.json',
    }


def capsules(x0, x1):
    """A house is a row of capsules: how many and where each begins (the same sum as in town_kit.py)."""
    n = math.ceil((x1 - x0 + .34) / 8.34 - 1e-6)
    c = (x1 - x0 - .34 * (n - 1)) / n
    return [[r(x0 + i * (c + .34)), r(x0 + i * (c + .34) + c)] for i in range(n)]


def streets():
    out = []
    rows = [(k, st, x0, x1, z, 'north', h, nm) for k, st, x0, x1, z, row, h, nm, *_ in D.ROOMS if row == 'b'] + [(k, st, x0, x1, z, 'south', h, nm) for k, st, x0, x1, z, h, nm in D.SOUTH]
    for k, st, x0, x1, z, side, h, nm in rows:
        if z == 'F':
            y, a, b, on = D.low((x0 + x1) / 2) + .6, 6.0, 14.0, 'floor'
        else:
            y, a, b, on = D.TIERS.get(z, z) if isinstance(z, str) else z, 6.0, 12.0, NAMES.get(z, 'the scales') if isinstance(z, str) else 'the scales'
        zz = sorted((-(D.YC + a), -(D.YC + b))) if side == 'north' else sorted((-(D.YC - a), -(D.YC - b)))
        door = -(D.YC + a) if side == 'north' else -(D.YC - a)
        q = {'id': k, 'name': nm, 'stage': st, 'street': on, 'side': side, 'min': [x0, r(y), r(zz[0])], 'max': [x1, r(y + h), r(zz[1])], 'front_z': r(door)}
        if on != 'floor' and st > 1:
            q['capsules'] = capsules(x0, x1)
        if on != 'floor':
            q['deck_z'] = sorted((r(door), r(door + (1.95 if side == 'north' else -1.95))))
        out.append(q)
    return {'houses': out, 'bridges': [{'x': [a, b], 'y': z, 'z': [r(-(D.YC + 4.15)), r(-(D.YC + q))]} for a, b, z, q in ((-27, 1.4, D.TIERS['B'], 2.6), (14.6, 69, D.TIERS['B'], 2.6), (-16, 60, D.TIERS['A'], 3.4), (-12, 69, D.TIERS['C'], 3.4), (60, 74.2, U.LAND, 3.4), (83, 92, U.LAND, 3.4))],
            'crossings': [{'x': x, 'y': D.TIERS[k], 'z': [r(-(D.YC + 3.4)), r(-(D.YC - 4.1))], 'wide': 2.0, 'high': 2.7} for x, k in ((36, 'B'), (24, 'C'), (-10, 'B'))],
            'stairs': [{'x': x, 'from': a, 'to': b, 'z': [r(-(D.YC + 3.2)), r(-(D.YC + 2.0))]} for x, a, b in ((27.5, -30.6, -23.6), (53, -37.6, -30.6), (-4.5, -30.6, -23.6), (15.5, -37.6, -30.6), (26, r(D.low(26) + .6), -37.6), (57.5, -30.6, U.LAND), (67.4, U.LAND, -22.25))],
            'ribs': [{'x': x, 'half': rib(x)} for x in RIBS], 'light_keel': {'y': -19.4, 'z': -D.YC, 'x': [[-34, 2.4], [13.6, 66]], 'name_of_the_town': {'at': [66.4, -18.35, -48], 'facing': 'east', 'size': [4.4, 1.25]}}}


if __name__ == '__main__':
    p = {'name': 'Рудный-7', 'axes': 'x east, y up, z south, metres of the game', 'about': 'A proposal of the art session. What it looks like and why: rudny-look.md. Made by rudny_plan.py.', 'fixed': fixed(), **U.plan(), 'streets': streets()}
    with open(os.path.join(HERE, 'rudny-plan.json'), 'w', encoding='utf8', newline='\n') as f:
        json.dump(p, f, ensure_ascii=False, indent=1)
    lift = p['way_in']['lift']
    hit = [h['name'] for h in p['streets']['houses'] if h['min'][0] < lift['x'] + lift['radius'] and h['max'][0] > lift['x'] - lift['radius'] and h['street'] != 'floor'
           and min(abs(q - lift['z']) for q in h.get('deck_z', [99])) < lift['radius'] and h['max'][1] > lift['stop']]
    print('домов', len(p['streets']['houses']), 'частей наверху', len(p['top']['parts']), '| Диск задевает:', hit or 'ничего')
