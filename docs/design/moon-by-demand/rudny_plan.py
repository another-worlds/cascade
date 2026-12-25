"""rudny-plan.json: the mine «Рудный-7» as boxes and points in metres of the game, for whoever builds it.

    python rudny_plan.py

x east, y up, z south (the game's axes; the drawings use x, -z, y). `fixed` does not change any more; the rest is a proposal.
"""
import json
import os

import town_data as D

HERE = os.path.dirname(os.path.abspath(__file__))
r = lambda v: round(v, 2)


def tube_of_cave(step=10):
    n = int((D.X1 - D.X0) / step)
    return [{'x': r(x), 'half_width': r(D.WIDE * D.girth(x) / 2), 'floor': r(D.low(x)), 'roof': r(D.top(x))} for x in (D.X0 + i * step for i in range(n + 1))]


def fixed():
    return {
        'cave': {'x': [D.X0, D.X1], 'z': -D.YC, 'wide': D.WIDE, 'high': D.HIGH, 'floor': r(D.FLOOR), 'crown': r(D.CROWN), 'sections': tube_of_cave()},
        'shaft': {'x': D.SHAFT[0], 'z': -D.SHAFT[1], 'round': 5.8, 'stops': list(D.STOPS), 'first_stop': 'the hall of the cage, street B'},
        'streets': {k: v for k, v in D.TIERS.items()},
        'between_streets': 7.0,
        'hole': {'x': D.HOLE[0], 'z': -D.HOLE[1], 'radius': D.HOLE[2]},
        'yard': 'walls, docks, headframe, module, tanks and the road stay by mvp-places.json and mvp-region-places.json',
    }


def plan():
    return {'name': 'Рудный-7', 'axes': 'x east, y up, z south, metres of the game', 'fixed': fixed()}


if __name__ == '__main__':
    try:
        import town_top as U
        more = U.plan()
    except ImportError:
        more = {}
    with open(os.path.join(HERE, 'rudny-plan.json'), 'w', encoding='utf8', newline='\n') as f:
        json.dump({**plan(), **more}, f, ensure_ascii=False, indent=1)
