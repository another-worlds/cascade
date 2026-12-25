"""Things that give way under a hand: pads with channels and piping, belts, a chair one sits in for eight hours. And bent sheets: panels, glass and frames laid on
a curved body. All of it is form."""
import math

import numpy as np
from mathutils import Matrix, Vector, noise

import parts as K
from parts import box, cut, fillet, hose, inset, loft, move, prism, put, quarter, rim, shell, slab, spin, stack, tube

V3 = Vector


# ---- pads

def pad(F, w, h, t, m, r=.05, channels=(), across=(), shape=None, piping=None, round_=.045, puff=.10, seed=None, n=None):
    """A cushion w by h, t thick, on the plane z 0. channels: the heights (y) of the seams that run across it, across: of those that run up. shape(x, y): more or less of it."""
    a, b = w / 2, h / 2
    r = min(r, a * .95, b * .95)
    nx, ny = n or (max(16, int(w / .011)), max(16, int(h / .011)))
    if K.DETAIL[0] < 2:
        nx, ny = max(6, nx // 5), max(6, ny // 5)
    G = []
    # Points crowd towards the edges, where it is round.
    ease = lambda s: math.sin(s * math.pi / 2) * .55 + s * .45
    for j in range(ny + 1):
        y = b * ease(2 * j / ny - 1)
        q = abs(y) - (b - r)
        half = a if q <= 0 else a - r + math.sqrt(max(0, r * r - q * q))
        row = []
        for i in range(nx + 1):
            x = half * ease(2 * i / nx - 1)
            dx, dy = abs(x) - (a - r), abs(y) - (b - r)
            d = r - math.hypot(max(dx, 0), max(dy, 0)) - min(max(dx, dy), 0) if max(dx, dy) > 0 else r - max(dx, dy)
            d = max(0.0, d)
            e = min(1, d / round_)
            z = t * (math.sqrt(1 - (1 - e) ** 2) * (1 - puff) + puff * min(1, d / (min(a, b))) ** .6)
            for c in channels:
                z -= t * .34 * math.exp(-((y - c) / .0075) ** 2) * e
            for c in across:
                z -= t * .34 * math.exp(-((x - c) / .0075) ** 2) * e
            if shape:
                z += shape(x, y) * e
            if seed is not None:
                p = V3((x * 9, y * 9, seed))
                z += .0022 * noise.noise(p) * e + .0016 * abs(noise.noise(p * 2.7)) * e
            row.append((x, y, z))
        G.append(row)
    V = [v for g in G for v in g]
    k = nx + 1
    f = [(j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i) for j in range(ny) for i in range(nx)]
    put(m, V, f, F, True)
    if piping:
        P = [(-a, -b), (a, -b), (a, b), (-a, b)]
        o = fillet(P, r, 10)
        hose(piping, [(x, y, t * .16) for x, y in o] + [(o[0][0], o[0][1], t * .16)], .0042, F, 10, 2)


def ribbon(m, P, w, t, F=None, up=(0, 0, 1), k=8):
    """A belt through the points, w wide; up: which way its face looks."""
    P = [V3(p) for p in P]
    U = [V3(u) for u in up] if isinstance(up[0], (tuple, list, Vector)) else [V3(up)] * len(P)
    Q, N = [], []
    E = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    for i in range(1, len(E) - 2):
        a, b, c, d = E[i - 1:i + 3]
        for j in range(k):
            s = j / k
            Q.append(.5 * ((2 * b) + (c - a) * s + (2 * a - 5 * b + 4 * c - d) * s * s + (3 * b - a - 3 * c + d) * s ** 3))
            N.append(U[i - 1].lerp(U[i], s))
    Q.append(P[-1])
    N.append(U[-1])
    prof = [(-.5, 0), (-.47, .5), (-.44, .5), (-.43, .36), (.43, .36), (.44, .5), (.47, .5), (.5, 0), (.47, -.5), (-.47, -.5)]
    rings = []
    for i, p in enumerate(Q):
        d = (Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]).normalized()
        n = (N[i] - d * N[i].dot(d)).normalized()
        s = d.cross(n)
        rings.append([tuple(p + s * a * w + n * b * t) for a, b in prof])
    loft(m, rings, F, caps=True, smooth=True)


def buckle(F):
    """Where four belts meet: it opens by a turn of the glove."""
    K.shell(F, cut(.085, .085, .022), .020, 'slate', .005)
    tube('ochre', (0, 0, .018), (0, 0, .027), .026, F, 24)
    box('dark', (.040, .008, .004), F @ move(0, 0, .028), .001)
    for a in range(4):
        G = F @ spin(a * math.pi / 2 + math.pi / 4) @ move(.052, 0, .006)
        rim('steel', cut(.030, .058, .006), .007, -.003, .003, G)


def chair(F, belts=True):
    """The driver's chair: a shell on a post, pads with side wings, a head rest, arms with a stick, four belts. F: on the floor, y ahead."""
    # What it stands on.
    for s in (-1, 1):
        slab('slate', s * .17 - .022, s * .17 + .022, -.30, .30, 0, .030, F, .008)
        slab('steel', s * .17 - .010, s * .17 + .010, -.29, .29, .028, .040, F, .003)
        for y in (-.27, .27):
            tube('steel', (s * .17, y, .038), (s * .17, y, .048), .011, F, 6)
    shell(F @ move(0, 0, .055), cut(.42, .36, .07), .030, 'dark', .010)
    tube('slate', (0, 0, .07), (0, 0, .20), .070, F, 40, .060)
    tube('steel', (0, 0, .18), (0, 0, .30), .042, F)
    for i in range(5):
        tube('rubber', (0, 0, .09 + i * .020), (0, 0, .105 + i * .020), .082 - i * .004, F)
    # The seat: a bowl of the shell, the pad in it.
    S = F @ move(0, .03, .335) @ spin(.09, 'X')
    shell(S @ move(0, 0, -.030), cut(.54, .55, .10), .050, 'slate', .020)
    wings = lambda x, y: .034 * max(0, (abs(x) - .150) / .085) ** 1.5 + .010 * max(0, y / .25) - .012 * math.exp(-((x / .11) ** 2 + ((y + .05) / .13) ** 2))
    pad(S @ move(0, .005, .012), .500, .510, .085, 'padding2', .075, channels=(-.09, .02, .13), across=(-.150, .150), shape=wings, piping='ochre')
    # The back.
    B = F @ move(0, -.225, .385) @ spin(-.17, 'X') @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))) @ Matrix.Scale(-1, 4, (1, 0, 0))
    P = [(-.235, -.02), (.235, -.02), (.262, .20), (.262, .50), (.205, .70), (.115, .755), (-.115, .755), (-.205, .70), (-.262, .50), (-.262, .20)]
    B1 = B @ move(0, 0, -.045)
    shell(B1 @ spin(math.pi, 'Y'), [(-x, y) for x, y in P], .055, 'white', .026)
    shell(B1 @ move(0, .36, -.052) @ spin(math.pi, 'Y'), cut(.27, .34, .07), .020, 'slate', .010)
    for i in range(4):
        slab('dark', -.085, .085, .26 + i * .055, .275 + i * .055, -.076, -.070, B1, .002)
    back = lambda x, y: .040 * max(0, (abs(x) - .145) / .090) ** 1.5 * (1 - .5 * max(0, (y - .1) / .25)) + .016 * math.exp(-((y + .22) / .11) ** 2)
    pad(B @ move(0, .335, -.004), .490, .640, .080, 'padding2', .085, channels=(-.21, -.10, .01, .12), across=(-.148, .148), shape=back, piping='ochre')
    pad(B @ move(0, .735, .012), .290, .165, .070, 'ochre', .060, channels=(0,), piping='slate', shape=lambda x, y: .012 * (x / .13) ** 2)
    shell(B @ move(0, .735, .014) @ spin(math.pi, 'Y'), cut(.285, .160, .05), .030, 'slate', .012)
    for s in (-1, 1):
        tube('steel', (s * .055, .62, -.030), (s * .055, .72, -.010), .0085, B)
        # The arms.
        A = F @ move(s * .305, -.10, .60)
        K.prism('slate', [(-.16, -.05), (-.05, -.075), (.13, -.028), (.32, -.026), (.345, 0), (.32, .012), (-.13, .012)], -.022, .022, A @ (spin(math.pi / 2, 'Z') @ spin(math.pi / 2, 'X')))
        pad(A @ move(0, .13, .012), .072, .36, .026, 'padding2', .034, round_=.022, piping=None)
        tube('steel', (s * -.055, -.115, -.02), (s * .010, -.115, -.02), .020, A)
    A = F @ move(.305, .235, .625)       # the stick under the right hand
    tube('rubber', (0, 0, 0), (0, .004, .034), .026, A, 24, .017)
    prof = [(0, .015), (.02, .017), (.05, .0195), (.075, .018), (.095, .021), (.112, .020), (.120, .012)]
    loft('dark', [[(r * 1.0 * math.cos(i * math.tau / 32), .004 + z * .18 + r * 1.18 * math.sin(i * math.tau / 32), .034 + z) for i in range(32)] for z, r in prof], A, smooth=True)
    tube('ochre', (0, .040, .135), (0, .049, .140), .0060, A)
    tube('red_paint', (-.010, .020, .148), (-.010, .021, .154), .0050, A)
    if belts:
        q = lambda x, y, z: S @ V3((x, y, z))
        c = q(.0, -.045, .118)
        n = S.to_3x3() @ V3((0, 0, 1))
        for s in (-1, 1):
            top = B @ V3((s * .085, .66, .092))
            mid = B @ V3((s * .092, .40, .100))
            low = B @ V3((s * .070, .10, .118))
            fw = (B.to_3x3() @ V3((0, 0, 1)))
            ribbon('strap', [B @ V3((s * .080, .72, -.055)), B @ V3((s * .082, .715, .040)), top, mid, low, c + (S.to_3x3() @ V3((s * .035, -.030, .004)))], .046, .0026, None, [fw, fw, fw, fw, (fw + n) / 2, n])
            ribbon('strap', [q(s * .262, -.17, .01), q(s * .235, -.15, .095), q(s * .150, -.09, .098), c + (S.to_3x3() @ V3((s * .040, -.010, .002)))], .046, .0026, None, [S.to_3x3() @ V3((s, 0, .3)), n, n, n])
            K.shell(Matrix.Translation(mid + fw * .003) @ (B.to_3x3().to_4x4()), cut(.060, .030, .006), .006, 'steel', .002)
        buckle(Matrix.Translation(c) @ S.to_3x3().to_4x4())


# ---- a curved body and what is laid on it

class Pod:
    """A body whose side view is the outline P in (y, z) and which is drawn in and rounded towards its sides. A point of it: (w, u), w across (w > 0 is x < 0: the right hand of who looks at its face), u along the outline."""

    def __init__(self, P, flat=.72, side=1.12, deep=.20, r=.26, bulge=.022):
        P, _ = K.ccw(P)
        self.flat, self.side, self.deep, self.bulge = flat, side, deep, bulge
        C = fillet(P, r, 14)
        self.C = np.array(C)
        d = np.linalg.norm(np.roll(self.C, -1, 0) - self.C, axis=1)
        self.s = np.concatenate(([0], np.cumsum(d)))
        self.L = self.s[-1]
        e = np.roll(self.C, -1, 0) - np.roll(self.C, 1, 0)
        e /= np.linalg.norm(e, axis=1)[:, None]
        self.N = np.stack((e[:, 1], -e[:, 0]), 1)       # out of the outline
        self.P = P
        self.edge = math.sqrt((side - flat) ** 2 * .5 + deep ** 2 * .5) * math.pi / 2
        self.W = flat + self.edge

    def u(self, y, z):
        """Where on the outline the point nearest to (y, z) lies."""
        i = int(np.argmin(np.linalg.norm(self.C - (y, z), axis=1)))
        return self.s[i]

    def at(self, w, u, h=0.0):
        u = u % self.L
        i = int(np.searchsorted(self.s, u, 'right') - 1)
        n = len(self.C)
        i = min(i, n - 1)
        t = (u - self.s[i]) / max(1e-9, self.s[i + 1] - self.s[i])
        j = (i + 1) % n
        c = self.C[i] * (1 - t) + self.C[j] * t
        m = self.N[i] * (1 - t) + self.N[j] * t
        m = m / np.linalg.norm(m)
        a = abs(w)
        sg = 1 if w >= 0 else -1
        if a <= self.flat:
            k = a / self.flat
            x, d = a, -self.bulge * (1 - k * k)
            nx, nn = 2 * self.bulge * k / self.flat, 1.0
        else:
            th = min(1.0, (a - self.flat) / self.edge) * math.pi / 2
            x, d = self.flat + (self.side - self.flat) * math.sin(th), self.deep * (1 - math.cos(th))
            nx, nn = self.deep * math.sin(th) + 1e-6, (self.side - self.flat) * math.cos(th)
        q = math.hypot(nx, nn)
        nx, nn = nx / q, nn / q
        y, z = c - m * d
        return V3((-sg * (x + nx * h), y + m[0] * nn * h, z + m[1] * nn * h))

    def frame(self, w, u, h=0.0):
        """A plate's frame on the body: x across, y along the outline, z out."""
        o = self.at(w, u, h)
        a, b = self.at(w - .01, u, h), self.at(w + .01, u, h)
        c, d = self.at(w, u - .01, h), self.at(w, u + .01, h)
        x, y = (b - a).normalized(), (d - c).normalized()
        z = x.cross(y).normalized()
        y = z.cross(x)
        return Matrix(((x.x, y.x, z.x, o.x), (x.y, y.y, z.y, o.y), (x.z, y.z, z.z, o.z), (0, 0, 0, 1)))


def grain(loops, step):
    """The same loops with more points: each side of the first is divided to steps not longer than `step`, the others alike."""
    a = loops[0]
    n = len(a)
    k = [max(1, math.ceil(math.dist(a[i], a[(i + 1) % n]) / step)) for i in range(n)]
    out = []
    for g in loops:
        q = []
        for i in range(n):
            p, r = g[i], g[(i + 1) % n]
            q += [(p[0] + (r[0] - p[0]) * j / k[i], p[1] + (r[1] - p[1]) * j / k[i]) for j in range(k[i])]
        out.append(q)
    return out


def bent(S, F, P, m, t=.030, lip=.012, e=None, base=.0, step=.045, inner=(.06, .14, .24, .36, .50, .66, .82), under='dark', crown=.0):
    """A panel with the outline P (w, u) laid on the body S: a rubber foot, a round rim, a face that follows the bend."""
    P, area = K.ccw(P)
    if K.DETAIL[0] < 2:
        step *= 4
        inner = inner[::3]
    n = len(P)
    per = sum(math.dist(P[i], P[(i + 1) % n]) for i in range(n))
    thick = 2 * area / per
    e = min(thick * .4, .05) if e is None else e
    q = quarter(4)
    loops = [fillet(P, e, 6, .004)] + [fillet(P, e, 6, .004 + lip * u) for u, v in q[::-1]]
    H = [base - .004] + [base + t - lip * v for u, v in q[::-1]]
    c = V3((sum(x for x, _ in P) / n, sum(y for _, y in P) / n))
    last = loops[-1]
    for k in inner:
        loops.append([(x + (c.x - x) * k, y + (c.y - y) * k) for x, y in last])
        H.append(base + t + crown * (1 - (1 - k) ** 2))
    loops = grain(loops, step)
    stack(m, [[tuple(S.at(x, y, h)) for x, y in g] for g, h in zip(loops, H)], F, bottom=False)
    if under:
        g = grain([fillet(P, e, 6, -.006), fillet(P, e, 6, -.006), fillet(P, e, 6, .010)], step)
        stack(under, [[tuple(S.at(x, y, h)) for x, y in a] for a, h in zip(g, (base - .02, base + t * .30, base + t * .34))], F, bottom=False, top=False)


def bent_glass(S, F, P, h=.0, e=.05, step=.05, m='pane', d=.0):
    """A pane that follows the body: one sheet."""
    P, _ = K.ccw(P)
    o = fillet(P, e, 6, d)
    n = len(P)
    c = V3((sum(x for x, _ in P) / n, sum(y for _, y in P) / n))
    loops = grain([o] + [[(x + (c.x - x) * k, y + (c.y - y) * k) for x, y in o] for k in (.12, .26, .42, .60, .80, .97)], step)
    stack(m, [[tuple(S.at(x, y, h)) for x, y in g] for g in loops], F, bottom=False)


def bent_rim(S, F, P, w, m, h0=-.02, h1=.030, e=.06, ein=None, step=.045, b=None):
    """A frame round an opening in the body, all its edges round."""
    P, _ = K.ccw(P)
    ein = max(.012, e - w * .4) if ein is None else ein
    b = min(.3 * (h1 - h0), .3 * w) if b is None else b
    q = quarter(3)
    I = inset(P, w)
    L, H = [], []
    for u, v in q:
        L.append(fillet(P, e, 7, b * u)); H.append(h0 + b * v)
    for u, v in q[::-1]:
        L.append(fillet(P, e, 7, b * u)); H.append(h1 - b * v)
    for u, v in q:
        L.append(fillet(I, ein, 7, -b * u)); H.append(h1 - b * v)
    for u, v in q[::-1]:
        L.append(fillet(I, ein, 7, -b * u)); H.append(h0 + b * v)
    L = grain(L, step)
    k = len(L[0])
    V = [tuple(S.at(x, y, h)) for g, h in zip(L, H) for x, y in g]
    f = [(j * k + i, j * k + (i + 1) % k, ((j + 1) % len(L)) * k + (i + 1) % k, ((j + 1) % len(L)) * k + i) for j in range(len(L)) for i in range(k)]
    put(m, V, f, F, True)


def louvre(F, w, h, n, m='slate', frame_='dark', deep=.05):
    """An opening with real slats in it."""
    rim(frame_, cut(w, h, min(w, h) * .12), .014, -.012, .010, F)
    prism('black', cut(w - .02, h - .02, min(w, h) * .10), -deep - .004, -deep, F)
    a, b = w - .030, h - .030
    for i in range(n):
        y = -b / 2 + b * (i + .5) / n
        box(m, (a, b / n * .92, .0055), F @ move(0, y, -.010) @ spin(.62, 'X'), .0024)


def wiring(F, P, colours, r=.006, gap=.0135, side=(1, 0, 0), clips=2):
    """Cables side by side along the points, held by clips."""
    s = V3(side).normalized()
    n = len(colours)
    for i, m in enumerate(colours):
        hose(m, [V3(p) + s * (i - (n - 1) / 2) * gap for p in P], r, F, 10, 8)
    for j in range(clips):
        t = (j + .5) / clips * (len(P) - 1)
        i = min(int(t), len(P) - 2)
        a, b = V3(P[i]), V3(P[i + 1])
        p, d = a.lerp(b, t - i), (b - a).normalized()
        z = s.cross(d)
        G = Matrix(((s.x, d.x, z.x, p.x), (s.y, d.y, z.y, p.y), (s.z, d.z, z.z, p.z), (0, 0, 0, 1)))
        box('dark', (n * gap + .014, .014, r * 2 + .008), F @ G, .003)
