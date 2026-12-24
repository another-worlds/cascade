"""The rooms of two shops of the gameplay: «Калибр» (weapons) behind the east gate of
«Колодец» and «Резьба» (modules) behind the stall front in «Проход 2».

The rooms, the counters and the light are here; the shelves, the goods, the tills
and the sellers are the gameplay's (ADR 0092 of its branch). Where they stand is in
stores.json: the walls behind them are flat and calm, nothing of ours is in their
boxes. make_well.py and make_market.py call this file: a shop is baked with the
place it opens to, so the light goes through its mouth both ways.
"""
import json
import math
import os

from city import WARM, grid

HERE = os.path.dirname(os.path.abspath(__file__))
STORES = json.load(open(os.path.join(HERE, 'stores.json'), encoding='utf8'))
WHITE, CLEAR = 0xfff0dc, 0xe8f0ff


def inside(name, step=1.7, ys=(1.65, .9)):
    """Where one stands in a shop."""
    q = STORES[name]
    c, taken = q['counter'], [s['box'] for s in q['shelves'].values()]
    return [p for p in grid(q['inside'], step, ys, .45) if not any(b[0] - .1 < p[0] < b[3] + .1 and b[2] - .1 < p[2] < b[5] + .1 for b in [c, *taken])]


def probes(k, name):
    for p in inside(name, 1.8, (1.15,)):
        k.probe(p)


def shell(k, b, open_side, xs, zs, near=.5):
    """What closes a room: a black hull behind the panels, plates under the feet, a dark ceiling in fields. `near`: how far it runs past the north wall."""
    x0, _, z0, x1, h, z1 = b
    for s in ('-x', '+x', '-z', '+z'):
        if s != open_side:
            w = k.side(b, s)
            w.box(w.t0 - (near if s[1] == 'x' else .5), w.t1 + .5, -.1, h + .2, .46, .54, 'soot', 0, dens=4)
    k.box((x0 - .3, -.5, z0 - .1), (x1 + .3, -.07, z1 + .1), 'soot', 0, dens=2)
    d, k.dens = k.dens, 30
    k.plates(xs, zs)
    k.dens = d
    k.box((x0 - .5, h + .1, z0 - near), (x1 + .5, h + .2, z1 + .5), 'soot', 0, dens=4)
    for a, c in zip(xs, xs[1:]):
        k.box((a + .02, h, z0), (c - .02, h + .08, z1), 'dark', .02)


def counter(k, b, face, paint, lit, glass=1):
    """A shop's counter: a lit foot, dark fields in a yellow frame, one of them a glass with small boxes, a steel top that stays empty for the till."""
    w, D = k.pane(b, face)
    a, c, y = w.t0, w.t1, b[4]
    w.box(a, c, .14, y - .06, .04, D - .02, 'slate', .03)
    w.box(a + .05, c - .05, 0, .16, .10, D - .06, 'dark', .01)
    w.box(a + .05, c - .05, .12, .145, .05, .08, lit, 0)
    w.box(a - .02, c + .02, y - .055, y, -.015, D + .015, 'steel', .015)
    w.box(a - .02, c + .02, y - .085, y - .05, -.025, .03, 'mustard', .008)
    n = 3
    for i in range(n):
        p, q = a + (c - a) * i / n + .04, a + (c - a) * (i + 1) / n - .04
        if i == glass:
            w.box(p, q, .24, y - .15, .015, .06, 'dark', .015)
            w.box(p + .05, q - .05, .29, y - .20, .008, .03, 'soot', 0)
            for v in (.31, .56):
                for j in range(5):
                    t = p + .12 + j * (q - p - .24) / 4
                    w.box(t - .05, t + .05, v, v + .09 + .04 * ((i + j) % 3), -.0, .02, ('mustard', 'pale', 'rust', 'teal', 'sand')[(i * 2 + j) % 5], .008)
        else:
            w.box(p, q, .24, y - .15, .01, .06, paint, .03)
            k.hatch(w, p + .08, q - .08, .68, .80, 'mustard', .2, .006)
    f = w.inward()
    k.area(w.p((a + c) / 2, .13, -.02), (f[0], -.7, f[2]), c - a, .05, 0xffd8a8 if lit == 'warm' else CLEAR, 3)


def ring(w, t, y, r0, r1, mat='ink', n=28, d=-.004):
    """A painted ring on a wall."""
    at = lambda r, a: (t + w.right * r * math.cos(a), y + r * math.sin(a))  # noqa: E731
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        w.quad([at(r0, a), at(r1, a), at(r1, b), at(r0, b)], mat, d)


def screw(k, p, q, r, mat='steel', edge='steel', pitch=.13):
    """A great screw from p to q: the shop's own sign."""
    L = math.dist(p, q)
    n = int(L / pitch)
    at = lambda s: tuple(a + (b - a) * s / L for a, b in zip(p, q))  # noqa: E731
    k.tube(p, q, r, mat, n=20)
    for i in range(1, n):
        s = i * pitch
        k.tube(at(s - .030), at(s), r * 1.02, edge, n=20, r2=r * 1.2, caps=False)
        k.tube(at(s), at(s + .030), r * 1.2, edge, n=20, r2=r * 1.02, caps=False)


# ---------------------------------------------------------------- «Калибр»

def kalibr(k, eyes=(), dens=20):
    """Weapons: a black room under one white line, dark red fields, the wall of hooks straight ahead, the counter on the left hand."""
    q = STORES['kalibr']
    b = x0, _, z0, x1, H, z1 = q['inside']
    k.room('kalibr', dens, eyes=inside('kalibr') + list(eyes))
    shell(k, b, '-z', [x0, 8.1, 10.0, 11.9, x1], [z0 - .5, z0 + .45, -19.4, -17.9, z1], near=.24)
    west, east, back, front = (k.side(b, s) for s in ('-x', '+x', '+z', '-z'))
    r, p = q['shelves']['ca_rack']['box'], q['shelves']['ca_packs']['box']
    m0, m1 = q['entry']['box'][0], q['entry']['box'][3]

    # The end wall: the rack's flat field between two yellow posts, the name over it in a light of its own.
    back.box(x0, r[3] + .1, 0, 2.52, .02, .2, 'slate', 0)
    for t in (r[0] - .24, r[3] + .24):
        back.box(t - .14, t + .14, 0, H, -.34, .3, 'dark', .04)
        back.box(t - .05, t + .05, .5, 2.3, -.365, -.33, 'soot', 0)
        back.box(t - .018, t + .018, .6, 2.2, -.38, -.36, 'signal', 0)
        back.box(t - .16, t + .16, 0, .34, -.38, .3, 'hazard', .02)
    back.box(r[0] - .1, r[3] + .1, 2.52, H, -.22, .3, 'dark', .04)
    back.box(r[0] - .1, r[3] + .1, 2.52, 2.57, -.26, -.2, 'mustard', .01)
    k.word(back, (r[0] + r[3]) / 2, 2.72, .46, 'КАЛИБР', 'ink', -.224, wide=1.35, space=1.7, dens=60)
    back.box(r[0] + .2, r[3] - .2, 3.30, 3.34, -.52, -.46, 'cold', 0)
    k.area(back.p((r[0] + r[3]) / 2, 3.29, -.62), (0, -.75, 1), r[3] - r[0] - .5, .08, CLEAR, 22)
    # Right of it the locked store: long cases on end behind a mesh.
    a, c = r[3] + .42, x1
    back.box(a, c, 0, .16, -.02, .4, 'dark', .02)
    back.box(a, c, 0, H, .40, .45, 'soot', 0)
    for i, (m, h) in enumerate((('dark', 1.52), ('rust', 1.34), ('slate', 1.6), ('dark', 1.42), ('teal', 1.3), ('slate', 1.52))):
        t = a + .2 + i * (c - a - .34) / 5.4
        back.box(t - .13, t + .13, .17, .17 + h, .12, .36, m, .03)
        back.box(t - .05, t + .05, .17 + h * .52, .17 + h * .62, .09, .13, 'steel', .008)
        for v in (.2, .82):
            back.box(t - .135, t + .135, .17 + h * v, .17 + h * v + .05, .11, .365, 'dark', .005)
    k.netting(back, a + .04, c - .04, .2, 2.3, .03, 2, 'grate', 'mustard')
    back.box(a, c, 2.34, H, -.06, .4, 'slate', .03)
    k.word(back, (a + c) / 2, 2.62, .26, 'СКЛАД 5', 'ink', -.064, dens=60)
    back.box(a + .15, c - .15, 2.30, 2.335, .1, .16, 'cold', 0)
    k.area(back.p((a + c) / 2, 2.29, .1), (0, -1, .1), c - a - .3, .1, CLEAR, 9)

    # Behind the seller: boxes by the row in a deep shelf, a red line over it, the law of the port.
    s0, s1 = -20.1, -16.95
    east.box(z0 - .1, z1 + .1, 0, .3, -.02, .4, 'dark', .02)
    east.box(s0, s1, .3, 2.42, .40, .45, 'slate', 0)
    for t in (s0, (s0 + s1) / 2, s1):
        east.box(t - .06, t + .06, .3, 2.5, -.02, .42, 'dark', .02)
    k.goods(east, s0 + .08, s1 - .08, (.34, .80, 1.22, 1.62, 2.02), .06, .38, ('rust', 'mustard', 'dark', 'slate', 'rust', 'pale'), (.14, .34), (.14, .29), (.02, .07), rim='steel')
    east.box(s0 + .1, s1 - .1, 2.40, 2.43, .05, .11, 'cold', 0)
    k.area(east.p((s0 + s1) / 2, 2.39, .0), (.35, -1, 0), s1 - s0 - .3, .1, CLEAR, 17)
    k.cladding(east, s0 - .06, s1 + .06, 2.52, H, 2, 1, ('wall', 'slate'), .0, .3)
    k.board(east, (s0 + s1) / 2, 2.95, 2.5, .46, 'ГРАНАТ НЕ ПРОДАЁМ', 'c-name', d=-.05, tag='!', spill=(0xffb43c, 3))
    k.cladding(east, z0, s0 - .06, .3, H, 1, [1.0, 1.7], ('dark', 'rust'), .0, .3)
    k.cladding(east, s1 + .06, z1, .3, H, 1, 1, 'slate', .0, .3)

    # The packs' wall: flat behind the shelf, a target painted over it.
    west.box(z0 - .1, z1 + .1, 0, 2.12, .01, .3, 'slate', 0)
    k.cladding(west, z0, z1, 2.16, H, [1.2, 2.9, 1.0], 1, ('wall', 'rust', 'wall'), .0, .3)
    west.box(z0, z1, 2.10, 2.17, -.05, .1, 'mustard', .01)
    t, y = (p[2] + p[5]) / 2, 2.79
    for r0, r1 in ((.43, .50), (.27, .34), (.11, .18), (0, .045)):
        ring(west, t, y, r0, r1)
    for u in (-.62, .62):
        k.stripe(west, t + u - .08, t + u + .08, y - .02, y + .02, 'ink')
    west.box(p[2] + .1, p[5] - .1, 3.30, 3.335, -.34, -.28, 'warm', 0)
    west.box(p[2], p[5], 3.335, H, -.38, .0, 'dark', .01)
    k.area(west.p(t, 3.28, -.36), (-.8, -1, 0), 2.2, .08, WHITE, 12)

    # The inner face of the front, a rolled shutter over the mouth.
    front.box(m0 - .1, m1 + .1, 2.9, H + .1, -.02, .3, 'dark', .03)
    front.box(m0, m1, 2.88, 2.94, -.08, .0, 'mustard', .01)
    front.tube((m0 + .1, 3.17, -.12), (m1 - .1, 3.17, -.12), .17, 'steel', n=20)
    k.cladding(front, x0, m0 - .05, .1, H, 1, [1.0, 2.2], ('dark', 'wall'), -.02, .1)
    k.cladding(front, m1 + .05, x1, .1, H, 1, [1.0, 2.2], ('dark', 'wall'), -.02, .1)
    k.lampline(front, x0 + .35, m0 - .5, 2.4, 'signal', -.05, .045)

    # The ceiling: two girders, one white line along the room, vents.
    for x in (8.1, 11.9):
        k.ibeam((x, H - .13, z0), (x, H - .13, z1), .22, .22, 'mustard')
    for z in (-20.55, -18.15):
        k.box((x0 + .3, H - .10, z - .09), (x1 - .3, H, z + .09), 'dark', .02)
        for a, c in ((x0 + .5, 7.8), (8.4, 11.6), (12.2, x1 - .35)):
            k.box((a, H - .115, z - .035), (c, H - .095, z + .035), 'cold', 0)
            k.area(((a + c) / 2, H - .13, z), (0, -1, 0), c - a, .08, CLEAR, 7)

    # The floor: a white frame round the glass case, the word at the counter, the lead from the way.
    d, k.dens = k.dens, 38
    n, e = k.ground(0, '+z'), k.ground(0, '+x')
    s = q['shelves']['ca_case']['box']
    for u0, u1, v0, v1 in ((s[0] - .28, s[3] + .28, s[2] - .30, s[2] - .24), (s[0] - .28, s[3] + .28, s[5] + .24, s[5] + .30), (s[0] - .28, s[0] - .22, s[2] - .24, s[5] + .24), (s[3] + .22, s[3] + .28, s[2] - .24, s[5] + .24)):
        k.stripe(n, -u1, -u0, v0, v1, 'mustard')
    k.word(e, -18.55, 11.72, .26, 'КАССА', wide=1.0, at='middle')
    k.dens = d

    counter(k, q['counter'], '-x', 'rust', 'cold')
    c = q['counter']
    k.downlight(((c[0] + c[3]) / 2 - .05, 3.02, (c[2] + c[5]) / 2), c[4], WHITE, .75, angle=78, size=.2, stem=.24, air=.5)
    k.downlight(((s[0] + s[3]) / 2, 3.02, (s[2] + s[5]) / 2 - .1), .9, WHITE, .75, angle=66, size=.2, stem=.24, air=.5)
    k.spot((10.7, H - .2, z0 + .25), (10.6, 0, z0 + 1.35), WHITE, 1.0 * math.pi * 10, angle=80, soft=.5, air=.25, radius=.1)
    k.area((9.6, .25, -19.6), (0, 1, 0), 5.0, 2.4, 0xffd9b8, 6)
    probes(k, 'kalibr')


# ---------------------------------------------------------------- «Резьба»

def rezba(k, eyes=(), dens=20):
    """Modules: a cold clean workshop at the end of a short throat; pedestals ahead, the long bench behind them under a great screw, the counter on the left."""
    q = STORES['rezba']
    b = x0, _, z0, x1, H, z1 = q['inside']
    t0, _, _, t1, TH, z2 = q['entry']['box']
    k.room('rezba', dens, eyes=inside('rezba') + [((t0 + t1) / 2, 1.65, z) for z in (-30.6, -29.4, -28.4)] + list(eyes))
    shell(k, b, '+z', [x0, -10.6, -8.33, -6.56, -4.79, x1], [z0, -34.0, -32.7, -31.4, z1])
    west, east, back, front = (k.side(b, s) for s in ('-x', '+x', '-z', '+z'))
    # The front has its hull too, round the throat.
    for a, c, lo in ((x0 - .4, t0 - .2, -.1), (t0 - .2, t1 + .2, TH + .1), (t1 + .2, x1 + .4, -.1)):
        front.box(a, c, lo, H + .2, .12, .2, 'soot', 0, dens=4)

    # The throat: a grate over a warm light, ribs with cold lines, a frame at its end.
    k.box((t0 - .3, -.5, z1 - .05), (t1 + .3, -.32, z2 - .02), 'soot', 0, dens=3)
    for t in (t0 + .30, t1 - .30):
        k.box((t - .30, -.07, z1), (t + .30, 0, z2 - .03), 'plate', .01)
    k.grating(t0 + .62, z1 + .02, t1 - .62, z2 - .05, 0, 'steel', 'z', pitch=.09, wide=.03, rib=.5, dens=12)
    k.box((t0 + .9, -.30, z1 + .1), (t0 + 1.0, -.26, z2 - .15), 'amber', 0)
    k.box((t1 - 1.0, -.30, z1 + .1), (t1 - .9, -.26, z2 - .15), 'amber', 0)
    way = [t0, 0, z1, t1, TH, z2]
    for s in ('-x', '+x'):
        w = k.side(way, s)
        w.box(z1 - .02, z2 - .02, -.1, TH + .1, .2, .28, 'soot', 0, dens=4)
        k.cladding(w, z1 + .05, z2 - .1, .02, TH, [1, 1], [.62, 1.9], ('dark', 'dark', 'slate', 'teal') if s == '-x' else ('dark', 'dark', 'teal', 'slate'), .0, .2)
        w.box(z1 + .18, z2 - .25, .66, .70, -.035, .02, 'mustard', .008)
        m = (z1 + z2) / 2
        w.box(m - .09, m + .09, .1, TH, -.05, .1, 'dark', .02)
        w.box(m - .02, m + .02, .75, 2.2, -.065, -.045, 'cold', 0)
        f = w.inward()
        k.area(w.p(m, 1.5, -.08), (f[0], 0, 0), .06, 1.4, CLEAR, 4)
    k.box((t0 - .1, TH, z1 - .02), (t1 + .1, TH + .1, z2 - .1), 'dark', 0)
    for z in (z1 + .55, z2 - .75):
        k.box((t0 + .5, TH - .025, z - .04), (t1 - .5, TH + .01, z + .04), 'cold', 0)
        k.area(((t0 + t1) / 2, TH - .04, z), (0, -1, 0), t1 - t0 - 1.0, .08, CLEAR, 8)
    k.gate(k.side(b, '+z'), t0, t1, TH, corner=.42, jamb=.34, d0=-.16, d1=.1, lit=None, hatch=True)

    # The end wall: flat behind the bench, the name and the great screw over it.
    back.box(x0, x1, 0, 2.2, .01, .3, 'slate', 0)
    back.box(x0, x1, 2.16, 2.76, -.16, .3, 'dark', .04)
    back.box(x0, x1, 2.13, 2.18, -.20, -.1, 'mustard', .01)
    k.word(back, (x0 + x1) / 2, 2.27, .38, 'РЕЗЬБА', 'ink', -.164, wide=1.5, space=2.2, dens=60)
    for t in (x0 + 1.6, x1 - 1.6):
        k.hatch(back, t - .7, t + .7, 2.33, 2.58, 'teal', .24, -.164)
    back.box(x0, x1, 2.76, H, .1, .3, 'wall', 0)
    screw(k, (x0 + .25, 3.05, z0 + .10), (x1 - .25, 3.05, z0 + .10), .145)
    for x in (x0 + .16, -10.0, -6.9, x1 - .16):
        back.box(x - .09, x + .09, 2.74, H, -.32, .3, 'mustard', .02)
    back.box(x0 + .3, x1 - .3, 2.765, 2.785, -.40, -.34, 'cold', 0)
    k.area(back.p((x0 + x1) / 2, 2.80, -.40), (0, 1, -.6), x1 - x0 - .8, .06, CLEAR, 7)
    k.area(back.p((x0 + x1) / 2, H - .15, -.75), (0, -.75, -1), x1 - x0 - .8, .08, CLEAR, 14)

    # Behind the seller: small drawers by the hundred, each with its mark.
    a, c = -34.1, -30.45
    west.box(z0, z1, 0, .2, -.02, .4, 'dark', .02)
    west.box(a - .05, c + .05, .2, 2.32, .12, .4, 'dark', .02)
    nt, ny = 9, 8
    for i in range(nt):
        for j in range(ny):
            p0, p1 = a + (c - a) * i / nt + .015, a + (c - a) * (i + 1) / nt - .015
            y0, y1 = .24 + 2.04 * j / ny + .012, .24 + 2.04 * (j + 1) / ny - .012
            west.box(p0, p1, y0, y1, .03 if (i * 5 + j * 3) % 11 else -.03, .14, ('teal', 'slate', 'slate', 'wall', 'teal', 'slate', 'pale')[(i * 3 + j * 5 + i * j) % 7], .012)
            west.box((p0 + p1) / 2 - .05, (p0 + p1) / 2 + .05, y1 - .07, y1 - .05, -.005 if (i * 5 + j * 3) % 11 else -.065, .04, 'steel', .004)
    west.box(a, c, 2.36, 2.39, -.12, -.06, 'cold', 0)
    west.box(z0, z1, 2.39, 2.50, -.16, .3, 'dark', .02)
    k.area(west.p((a + c) / 2, 2.35, -.14), (-.55, -1, 0), c - a - .2, .08, CLEAR, 13)
    k.cladding(west, z0, z1, 2.52, H, [1.4, 2.6, 1.3], 1, ('wall', 'slate', 'wall'), .0, .3)
    k.lampline(west, -33.6, -31.6, 2.96, 'signal', -.03, .045)
    west.box(z0, a - .05, .2, 2.39, .0, .4, 'slate', .02)
    west.box(c + .05, z1 + .1, .2, 2.39, .0, .4, 'slate', .02)

    # Across from it: wheels and hoses of ships on a mesh, in a niche.
    a, c = -34.3, -30.6
    for u0, u1, v0, v1 in ((z0, a, 0, H), (c, z1, 0, H), (a, c, 2.7, H), (a, c, 0, .72)):
        east.box(u0, u1, v0, v1, .0, .4, 'slate', .02)
    east.box(a, c, .72, 2.7, .40, .44, 'wall', 0)
    east.box(a, c, .72, .78, -.03, .4, 'mustard', .01)
    k.netting(east, a + .05, c - .05, .84, 2.62, .30, 3, 'grate', 'dark')
    for t, y, r, m, n in ((a + .55, 2.05, .34, 'steel', 6), (a + 1.32, 2.28, .22, 'mustard', 5), (a + 1.18, 1.52, .26, 'rust', 6), (a + 2.05, 1.95, .38, 'teal', 8), (a + 2.95, 2.18, .26, 'steel', 5), (a + 3.15, 1.45, .22, 'mustard', 6), (a + .45, 1.22, .20, 'rust', 5)):
        k.wheel(east.p(t, y, .20), 'x', r, .08, m, n, 20)
    for i in range(4):
        t = a + 1.75 + i * .42
        screw(k, east.p(t, .80, .18), east.p(t, 1.22 - .08 * (i % 2), .18), .07, 'steel', ('steel', 'mustard')[i % 2], .075)
    east.box(a + .1, c - .1, 2.66, 2.69, .02, .08, 'cold', 0)
    k.area(east.p((a + c) / 2, 2.64, -.02), (.6, -1, 0), c - a - .3, .08, CLEAR, 14)

    # The inner face of the front: what the shop does for a customer.
    k.cladding(front, x0, t0 - .36, .1, H, [1.0, 2.0, .8], [.7, 2.5], ('dark', 'dark', 'dark', 'slate', 'wall', 'slate'), -.02, .1)
    k.board(front, -10.45, 1.86, 1.36, 1.9, 'УСТАНОВКА', 'c-poster', sub='СКАФАНДР · БОРТ · СУДНО', d=-.06, tag='gate', spill=(0xffb060, 6))
    front.box(t0 - .36, x1, TH + .36, H, -.02, .1, 'wall', .02)
    front.box(t1 + .36, x1, .1, TH + .36, -.02, .1, 'dark', 0)

    # The ceiling: pipes along it, two rows of cold lamps.
    for i, (r, m) in enumerate(((.09, 'teal'), (.06, 'steel'), (.06, 'steel'))):
        z = z1 - .28 - i * .2
        k.tube((x0, H - .16, z), (x1, H - .16, z), r, m, n=14, caps=False)
        for x in (-11.4, -8.9, -5.4):
            k.tube((x - .04, H - .16, z), (x + .04, H - .16, z), r * 1.18, 'dark', n=14)
    for x in (-10.6, -8.33, -6.1):
        k.ibeam((x, H - .10, z0 + .4), (x, H - .10, z1), .16, .16, 'dark')
    for z in (-31.75, -33.55):
        for a, c in ((x0 + .4, -10.9), (-10.3, -8.65), (-8.0, -6.4), (-5.8, x1 - .3)):
            k.box((a, H - .07, z - .10), (c, H, z + .10), 'dark', .02)
            k.box((a + .06, H - .085, z - .05), (c - .06, H - .065, z + .05), 'cold', 0)
            k.area(((a + c) / 2, H - .10, z), (0, -1, 0), c - a - .1, .12, CLEAR, 7)

    # The floor: a yellow frame round the three pedestals, the word at the counter.
    d, k.dens = k.dens, 38
    n, e = k.ground(0, '-z'), k.ground(0, '-x')
    s = [v['box'] for i, v in q['shelves'].items() if i != 'cm_wall']
    a, c = min(v[0] for v in s) - .4, max(v[3] for v in s) + .4
    f0, f1 = s[0][2] - .34, s[0][5] + .34
    for u0, u1, v0, v1 in ((a, c, f0, f0 + .06), (a, c, f1 - .06, f1), (a, a + .06, f0 + .06, f1 - .06), (c - .06, c, f0 + .06, f1 - .06)):
        k.stripe(n, u0, u1, -v1, -v0, 'mustard')
    k.word(e, 32.2, 10.0, .26, 'КАССА', wide=1.0, at='middle')
    k.dens = d

    counter(k, q['counter'], '+x', 'teal', 'cold')
    c = q['counter']
    k.downlight(((c[0] + c[3]) / 2 + .05, 3.0, (c[2] + c[5]) / 2), c[4], WHITE, .75, angle=78, size=.2, stem=.24, air=.5)
    for v in s:
        x, z = (v[0] + v[3]) / 2, (v[2] + v[5]) / 2
        k.spot((x, H - .12, z + .5), (x, .9, z), WHITE, 16, angle=44, soft=.6, air=.35, radius=.08)
        k.tube((x, H - .14, z + .5), (x, H, z + .5), .10, 'dark', n=16)
        k.tube((x, H - .15, z + .5), (x, H - .135, z + .5), .08, 'warm', n=16)
    k.area((-8.4, .25, -31.6), (0, 1, 0), 5.0, 1.6, 0xdfe8ee, 6)
    k.area(((t0 + t1) / 2, .02, (z1 + z2) / 2), (0, 1, 0), 1.8, 1.8, WARM, 3)
    probes(k, 'rezba')
    k.probe(((t0 + t1) / 2, 1.15, -29.0))
