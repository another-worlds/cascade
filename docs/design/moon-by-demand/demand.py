"""What the roads of the district carry at full output, counted from the data of the core.

    python demand.py PATH/TO/mvp-region.json

Every need is met by the nearest maker that still has goods; a crate goes by the
shortest way. «Рудный-7» works at full output here, in the game it is captured at first.
"""
import collections
import heapq
import json
import sys

R = json.load(open(sys.argv[1], encoding='utf8'))
GOODS, NODES = R['goods'], {n['id']: n for n in R['nodes']}


def length(p):
    return sum(((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5 for a, b in zip(p, p[1:]))


ROADS = {r['id']: dict(r, m=length(r['pts'])) for r in R['roads']}
WAYS = collections.defaultdict(list)
for r in ROADS.values():
    WAYS[r['a']].append((r['b'], r['id'], r['m']))
    WAYS[r['b']].append((r['a'], r['id'], r['m']))


def path(a, b, without=()):
    heap, seen = [(0, a, [])], set()
    while heap:
        d, n, p = heapq.heappop(heap)
        if n == b:
            return d, p
        if n not in seen:
            seen.add(n)
            for m, i, l in WAYS[n]:
                if i not in without:
                    heapq.heappush(heap, (d + l, m, p + [i]))
    return None, None


def rates():
    make, use = collections.defaultdict(collections.Counter), collections.defaultdict(collections.Counter)
    for n in NODES.values():
        for g, v in n['uses'].items():
            use[g][n['id']] += v
        for c in n['recipes']:
            for g, v in c['in'].items():
                use[g][n['id']] += v * c['per_min']
            for g, v in c['out'].items():
                make[g][n['id']] += v * c['per_min']
    return make, use


def tons(g, crates_a_minute):
    return crates_a_minute * 60 * GOODS[g]['unit_kg'] / 1000


def flows():
    make, use = rates()
    flow = collections.defaultdict(collections.Counter)
    for g in GOODS:
        m, u = dict(make[g]), dict(use[g])
        for _, a, b in sorted((path(a, b)[0], a, b) for a in m for b in u):
            q = min(m[a], u[b])
            if q > 1e-9:
                m[a] -= q
                u[b] -= q
                for i in path(a, b)[1]:
                    flow[i][g] += q
    return flow


if __name__ == '__main__':
    make, use = rates()
    flow = flows()
    total = 0
    print('road | km | width | t/h | trips of six crates an hour, one way | way round')
    for i, r in ROADS.items():
        t = sum(tons(g, v) for g, v in flow[i].items())
        total += t * r['m'] / 1000
        d = path(r['a'], r['b'], (i,))[0]
        print(f"{r['name']} | {r['m'] / 1000:.1f} | {r['width']} | {t:.0f} | {sum(flow[i].values()) * 10:.0f} | {'none' if d is None else f'x{d / r['m']:.1f}'}")
    print(f"all roads: {sum(r['m'] for r in ROADS.values()) / 1000:.1f} km, {total:.0f} t*km an hour")
    for n in NODES.values():
        got = sum(tons(g, v * c['per_min']) for c in n['recipes'] if c['in'] for g, v in c['in'].items() if g != 'water')
        gave = sum(tons(g, v * c['per_min']) for c in n['recipes'] if c['in'] for g, v in c['out'].items())
        if got:
            print(f"{n['name']}: in {got:.0f} t/h without water, out {gave:.0f}, the rest {got - gave:.0f}")
