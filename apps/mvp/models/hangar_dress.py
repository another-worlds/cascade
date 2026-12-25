"""What the storey of boxes, the riding room, the ring shaft and the deep hangar share (ADR 0098, ADR 0104).

Big plain walls, floors of plates, lamps and long windows for halls that a ship stands in.
"""


def panels(k, w, a, b, y0, y1, n, low=4.4):
    """A big plain wall: ribs, a tall panel over a darker foot, a belt with a lit line, a run of pipes at the top."""
    r = k.r
    w.box(a, b, y0, y1 + .3, .5, .6, 'dark', 0)
    for i in range(n + 1):
        t = max(a + .18, min(b - .18, a + (b - a) * i / n))
        w.box(t - .18, t + .18, y0, y1, .02, .5, 'dark', .03)
    for i in range(n):
        s, e = a + (b - a) * i / n + .22, a + (b - a) * (i + 1) / n - .22
        if e - s < .4:
            continue
        w.box(s, e, y0 + .1, y0 + 1.0, .1, .4, 'dark', .03)
        c = r.random()
        if c < .62:
            m = r.choice(['wall', 'wall', 'pale'])
            q = max(1, round((e - s) / 2.4))
            for j in range(q):
                w.box(s + (e - s) * j / q + .02, s + (e - s) * (j + 1) / q - .02, y0 + 1.05, y0 + low - .1, .14, .4, m, .04)
        elif c < .84:
            y = y0 + 1.3
            while y < y0 + low - .4:
                rr = r.choice([.08, .12, .17])
                w.tube((s - .2, y + rr, .3), (e + .2, y + rr, .3), rr, r.choice(['steel', 'brass', 'pale', 'teal', 'orange']), n=10, caps=False)
                y += 2 * rr + r.uniform(.12, .3)
        else:
            w.box(s, e, y0 + 1.05, y0 + low - .1, .2, .4, 'dark', .02)
            for j in range(6):
                w.box(s + .15, e - .15, y0 + 1.4 + j * .42, y0 + 1.6 + j * .42, .1, .24, 'steel', .01)
        if y1 - y0 > low + 2:
            w.box(s, e, y0 + low + .45, y1 - 1.5, .16, .4, r.choice(['wall', 'wall', 'pale', 'dark']), .05)
    if y1 - y0 > low + 2:
        w.box(a, b, y0 + low, y0 + low + .36, -.04, .5, 'dark', .04)
        for y, rr, m in ((y1 - 1.15, .16, 'steel'), (y1 - .72, .1, 'brass'), (y1 - .35, .14, 'teal')):
            w.tube((a, y, .26), (b, y, .26), rr, m, n=10, caps=False)


def plates(k, x0, z0, x1, z1, size=3.9):
    n, m = max(1, round((x1 - x0) / size)), max(1, round((z1 - z0) / size))
    k.box((x0 - .3, -.2, z0 - .3), (x1 + .3, -.1, z1 + .3), 'dark', 0)
    for i in range(n):
        for j in range(m):
            k.box((x0 + (x1 - x0) * i / n + .008, -.06, z0 + (z1 - z0) * j / m + .008), (x0 + (x1 - x0) * (i + 1) / n - .008, 0, z0 + (z1 - z0) * (j + 1) / m - .008), 'plate', .012)


def lamp(k, x, z, y, mat, L=3.0, along='x', w=.3, power=0, reach=24):
    a, b = (L / 2, w) if along == 'x' else (w, L / 2)
    k.box((x - a - .12, y, z - b - .12), (x + a + .12, y + .3, z + b + .12), 'dark', .03)
    k.box((x - a, y - .04, z - b), (x + a, y, z + b), mat, 0)
    if power:
        k.lamp((x, y - 1.6, z), 0xffc98a if mat == 'warm' else 0xdcebff, power, reach)


def window(k, x0, x1, y0, y1, z0, z1):
    """The frame of a long window through a wall: a deep sill, posts, a warm line on both sides."""
    k.box((x0 - .3, y0 - .22, z0 - .06), (x1 + .3, y0, z1 + .06), 'dark', .03)
    k.box((x0 - .3, y1, z0 - .06), (x1 + .3, y1 + .3, z1 + .06), 'dark', .03)
    for x in (x0 - .3, x1):
        k.box((x, y0, z0 - .06), (x + .3, y1, z1 + .06), 'dark', .03)
    n, m = round((x1 - x0) / 3.6), (z0 + z1) / 2
    for i in range(1, n):
        x = x0 + (x1 - x0) * i / n
        k.box((x - .07, y0, m - .16), (x + .07, y1, m + .16), 'dark', .02)
    for z in (z0 - .07, z1 + .05):
        k.box((x0, y1 + .06, z), (x1, y1 + .11, z + .02), 'warm', 0)
