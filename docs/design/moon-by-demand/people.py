"""People in work suits for the drafts of the Moon: soft cloth with folds, hard plates, hands with fingers, a pose that is a job.

A person stands in a frame F: y is where he looks, x his right hand, z up. The cloth is melted into one skin and folded
round its joints; what is hard is put on it from parts.py.
"""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

import parts as K
from parts import box, hose, loft, move, prism, put, slab, spin, tube

UPPER, FORE, THIGH, SHIN = .30, .27, .44, .43


def bend(a, b, l1, l2, pole):
    """The joint between a and b, bent towards the pole; b is pulled in when it is out of reach."""
    a, b, pole = Vector(a), Vector(b), Vector(pole)
    d = b - a
    L = min(d.length, (l1 + l2) * .995)
    b = a + d.normalized() * L
    k = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    h = math.sqrt(max(0, l1 * l1 - k * k))
    u = d.normalized()
    p = pole - u * pole.dot(u)
    return a + u * k + p.normalized() * h, b


def solid(rings):
    """A closed solid through rings of points."""
    n = len(rings[0])
    V = [tuple(v) for r in rings for v in r]
    F = [tuple(range(n))[::-1], tuple(range(len(V) - n, len(V)))]
    F += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rings) - 1) for i in range(n)]
    return V, F


def limb(P, n=20):
    """A soft limb through (point, radius), round at its ends."""
    pts = [Vector(p) for p, _ in P]
    rings = []
    for i, (p, r) in enumerate(P):
        d = (pts[min(i + 1, len(P) - 1)] - pts[max(i - 1, 0)]).normalized()
        q = d.to_track_quat('Z', 'Y').to_matrix()
        circle = [q @ Vector((math.cos(k * math.tau / n), math.sin(k * math.tau / n), 0)) for k in range(n)]
        if i == 0:
            rings += [[pts[0] - d * r * .7 + c * r * .5 for c in circle], [pts[0] - d * r * .35 + c * r * .86 for c in circle]]
        rings.append([pts[i] + c * r for c in circle])
        if i == len(P) - 1:
            rings += [[pts[-1] + d * r * .35 + c * r * .86 for c in circle], [pts[-1] + d * r * .7 + c * r * .5 for c in circle]]
    return solid(rings)


def ball(c, r, M=None, n=22, m=14):
    c = Vector(c)
    M = M or Matrix.Identity(3)
    return solid([[c + M @ Vector((r[0] * math.cos(a) * math.cos(t), r[1] * math.cos(a) * math.sin(t), r[2] * math.sin(a))) for t in (k * math.tau / n for k in range(n))]
                  for a in (-math.pi / 2 + .12 + j * (math.pi - .24) / m for j in range(m + 1))])


def melt(solids, voxel):
    """Many solids to one skin: corners and faces as arrays."""
    V, F = [], []
    for v, f in solids:
        F += [tuple(i + len(V) for i in q) for q in f]
        V += v
    me = bpy.data.meshes.new('melt')
    me.from_pydata(V, [], F)
    o = bpy.data.objects.new('melt', me)
    bpy.context.collection.objects.link(o)
    a = o.modifiers.new('r', 'REMESH')
    a.mode, a.voxel_size = 'VOXEL', voxel
    b = o.modifiers.new('s', 'SMOOTH')
    b.factor, b.iterations = .5, 7
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    m = e.to_mesh()
    v = np.empty(len(m.vertices) * 3)
    n = np.empty(len(m.vertices) * 3)
    m.vertices.foreach_get('co', v)
    m.vertices.foreach_get('normal', n)
    f = [tuple(p.vertices) for p in m.polygons]
    e.to_mesh_clear()
    bpy.data.objects.remove(o)
    return v.reshape(-1, 3), n.reshape(-1, 3), f


def fold(V, N, bones, deep, seed):
    """Press folds into the cloth: rings round a limb, close and deep at its joints. Tells the bone and the place along it."""
    best, which, at = np.full(len(V), 1e9), np.zeros(len(V), int), np.zeros(len(V))
    for i, (a, b, *_) in enumerate(bones):
        a, d = np.array(a), np.array(b) - np.array(a)
        t = np.clip((V - a) @ d / (d @ d), 0, 1)
        q = np.linalg.norm(V - a - t[:, None] * d, axis=1) / bones[i][4]
        m = q < best
        best[m], which[m], at[m] = q[m], i, t[m]
    out = np.zeros(len(V))
    for i, (a, b, j0, j1, _) in enumerate(bones):
        m = which == i
        if not m.any():
            continue
        a_, d = np.array(a), np.array(b) - np.array(a)
        L = np.linalg.norm(d)
        u = d / L
        x = np.cross(u, [.3, .8, .5])
        x /= np.linalg.norm(x)
        y = np.cross(u, x)
        q = V[m] - a_
        phi = np.arctan2(q @ y, q @ x)
        t = at[m]
        env = .22 + j0 * np.exp(-(t / .20) ** 2) + j1 * np.exp(-((1 - t) / .20) ** 2)
        wob = .55 * np.sin(phi + seed + i) + .35 * np.sin(2 * phi + 1.7 * i) + .22 * np.sin(3 * phi + seed)
        s = np.sin(t * L * 78 + 2.3 * wob + i)
        s2 = np.sin(t * L * 41 - 3.1 * wob + 2 * i)
        out[m] = env * (np.sign(s) * np.abs(s) ** .7 * .55 + s2 * .45)
    return V + N * (out * deep)[:, None], which, at


def hand(F, wrist, toward, up, curl, side):
    """A glove: a palm, four fingers and a thumb. `toward` is where the fingers point, `up` the back of the hand."""
    y = Vector(toward).normalized()
    z = Vector(up)
    z = (z - y * z.dot(y)).normalized()
    x = y.cross(z)
    M = F @ Matrix(((x.x, y.x, z.x, wrist[0]), (x.y, y.y, z.y, wrist[1]), (x.z, y.z, z.z, wrist[2]), (0, 0, 0, 1)))
    tube('dark', (0, -.035, 0), (0, .012, 0), .052, M, 18)
    tube('fabric', (0, -.055, 0), (0, -.030, 0), .060, M, 18)
    box('rubber', (.098, .105, .050), M @ move(0, .060, 0), .020)
    box('grey', (.074, .070, .016), M @ move(0, .055, .028), .007)
    for i in range(4):
        px = -.036 + i * .024
        p = Vector((px, .108, 0))
        a = 0.0
        for k, l in enumerate((.040, .030, .022)):
            a += curl * (.75, 1.0, .8)[k] + (i - 1.5) * .02
            q = p + Vector((0, math.cos(a), -math.sin(a))) * l
            tube('rubber', p, q, .0135 - k * .0012, M, 10, .0128 - k * .0012)
            p = q
    p = Vector((-side * .048, .035, -.006))
    for k, l in enumerate((.040, .034)):
        a = .5 + curl * .5 * (k + 1)
        q = p + Vector((-side * math.cos(a) * .7, .75, -math.sin(a) * .6)).normalized() * l
        tube('rubber', p, q, .0160 - k * .002, M, 10, .0145 - k * .002)
        p = q


def person(F, hips=(0, 0, .97), lean=0.0, tilt=0.0, twist=0.0, hands=((.34, .16, .92), (-.34, .10, .90)), feet=((.13, -.04, 0), (-.14, .08, 0)), toes=(-.18, .22),
           look=(0.0, 0.0), elbows=((.6, -.7, -.3), (-.6, -.7, -.3)), knees=((.12, 1, 0), (-.12, 1, 0)), curl=(.35, .35), points=(None, None), backs=(None, None), accent='ochre', kneel=None, seed=1.0, own=False):
    """Everything in the person's own metres. hands, feet: right, then left. look: turn and nod of the head. kneel: the foot that rests on its toes. own: seen from his
    own eyes, only the arms."""
    hip = Vector(hips)
    TR = Matrix.Rotation(twist, 3, 'Z') @ Matrix.Rotation(-lean, 3, 'X') @ Matrix.Rotation(tilt, 3, 'Y')

    def tor(x, y, z):    # a point of the trunk, z above the hips
        return hip + TR @ Vector((x, y, z))
    sh = [tor(.225, 0, .47), tor(-.225, 0, .47)]
    hp = [hip + Vector((.105, 0, -.02)), hip + Vector((-.105, 0, -.02))]
    arms, legs = [], []
    for i in (0, 1):
        arms.append((sh[i], *bend(sh[i], hands[i], UPPER, FORE, elbows[i])))
        an = Vector(feet[i]) + (Vector((0, 0, .11)) if kneel != i else Vector((0, .18, .24)))
        legs.append((hp[i], *bend(hp[i], an, THIGH, SHIN, knees[i])))
    # The cloth.
    S = [ball(tor(0, 0, .36), (.215, .165, .225), TR), ball(tor(0, .012, .14), (.198, .165, .17), TR), ball(hip, (.200, .165, .135), Matrix.Rotation(twist * .4, 3, 'Z')), ball(tor(0, -.01, .50), (.17, .13, .10), TR)] if not own else []
    bones = [(tuple(hip), tuple(tor(0, 0, .5)), .5, .1, .24)]
    for a, e, w in arms:
        S.append(limb([(a, .104), (a.lerp(e, .45), .098), (e, .084), (e.lerp(w, .35), .086), (e.lerp(w, .9), .064)]))
        bones += [(tuple(a), tuple(e), .55, 1.0, .11), (tuple(e), tuple(w), 1.0, .5, .09)]
    for h, k, a in legs:
        if own:
            continue
        S.append(limb([(h, .135), (h.lerp(k, .45), .125), (k, .102), (k.lerp(a, .22), .106), (k.lerp(a, .40), .098)]))
        bones += [(tuple(h), tuple(k), .7, 1.0, .14), (tuple(k), tuple(a), 1.0, .3, .12)]
    V, N, Q = melt(S, .0125)
    V, which, at = fold(V, N, bones, .0085, seed)
    c = V[np.array([q[0] for q in Q])]
    b, t = which[np.array([q[0] for q in Q])], at[np.array([q[0] for q in Q])]
    dark = np.zeros(len(Q), bool)
    for i, (j, lo, hi) in enumerate(((1, .86, 1), (2, 0, .20), (3, .86, 1), (4, 0, .20), (5, .80, 1), (6, 0, .16), (7, .80, 1), (8, 0, .16))):
        dark |= (b == j) & (t >= lo) & (t <= hi)
    band = ((b == 1) | (b == 3)) & (t > .30) & (t < .40)
    for name, m in (('fabric2', dark), (accent, band), ('fabric', ~dark & ~band)):
        idx = np.nonzero(m)[0]
        used, inv = np.unique([i for k in idx for i in Q[k]], return_inverse=True) if len(idx) else ([], [])
        fc, p = [], 0
        for k in idx:
            n = len(Q[k])
            fc.append(tuple(int(v) for v in inv[p:p + n]))
            p += n
        if len(idx):
            put(name, V[used], fc, F, True, own=.5)
    del c
    # Boots: a shaft, a foot, a sole that keeps its tread.
    for i, (h, k, a) in enumerate(legs if not own else ()):
        yaw, sole = toes[i], Vector(feet[i])
        pitch = 0.0 if kneel != i else -1.05
        B = move(*sole) @ spin(yaw) @ (Matrix.Identity(4) if kneel != i else move(0, .20, .02) @ spin(pitch, 'X') @ move(0, -.20, 0))
        at_ = lambda x, y, z: B @ Vector((x, y, z))
        top = k.lerp(a, .36)
        W = [limb([(top, .094), (k.lerp(a, .7), .080), (at_(0, -.02, .15), .076), (at_(0, -.03, .085), .072)]),
             limb([(at_(0, -.055, .066), .058), (at_(0, .05, .066), .062), (at_(0, .135, .052), .056), (at_(0, .19, .045), .042)])]
        v, n_, q = melt(W, .012)
        v, _, _ = fold(v, n_, [(tuple(top), tuple(at_(0, -.02, .10)), .1, .9, .1)], .0035, seed + i)
        put('fabric', v, q, F, True, own=.25)
        O = [(.050, -.125), (.062, -.06), (.054, .02), (.066, .11), (.058, .20), (.030, .245), (-.022, .245), (-.050, .20), (-.058, .11), (-.050, .02), (-.058, -.06), (-.046, -.125), (0, -.145)]
        prism('rubber', O, 0, .030, F @ B)
        prism('dark', [(x * 1.02, y * 1.01) for x, y in O], .030, .046, F @ B)
        G = F @ K_frame(top, a - top)
        tube('dark', (0, 0, -.012), (0, 0, .018), .099, G, 24)
        # The knee: a plate with two edges and a small sign of colour.
        d = ((k - h).normalized() - (a - k).normalized())
        d = d.normalized() if d.length > .12 else (Matrix.Rotation(yaw, 3, 'Z') @ Vector((0, 1, 0)))
        J = F @ look_at(k + d * .098, d, (h - a).normalized())
        prism('dark', [(-.062, -.085), (.062, -.085), (.074, -.02), (.060, .080), (-.060, .080), (-.074, -.02)], -.045, .012, J)
        prism('grey', [(-.044, -.060), (.044, -.060), (.052, -.01), (.040, .052), (-.040, .052), (-.052, -.01)], .010, .021, J)
        prism(accent, [(-.014, .018), (.014, .018), (0, -.004)], .020, .023, J)
    for i, (a, e, w) in enumerate(arms):
        side = 1 if i == 0 else -1
        d = (w - e).normalized()
        up = backs[i] or (Vector((0, 0, 1)) if abs(d.z) < .8 else Vector((side, .2, 0)))
        hand(F, w, points[i] or d, up, curl[i], side)
        G = F @ look_at(e.lerp(w, .62) + (Vector(up) - d * Vector(up).dot(d)).normalized() * .070, up, d)
        prism('dark', [(-.044, -.075), (.044, -.075), (.050, .055), (.026, .085), (-.026, .085), (-.050, .055)], -.040, .010, G)
        prism('grey', [(-.030, -.050), (.030, -.050), (.034, .040), (-.034, .040)], .008, .017, G)
        if i == 1:
            box('cyan', (.034, .022, .002), G @ move(0, .010, .018), 0)
        P = F @ look_at(a.lerp(e, .16) + (a - tor(0, 0, .45)).normalized() * .070, (a - tor(0, 0, .45)), (a - e))
        prism('grey', [(-.070, -.075), (.070, -.075), (.082, .02), (.046, .080), (-.046, .080), (-.082, .02)], -.035, .012, P)
        slab(accent, -.050, .050, -.050, -.034, .010, .014, P, .002)
    if own:
        return
    trunk(F @ Matrix.Translation(hip) @ TR.to_4x4(), accent)
    helmet(F @ Matrix.Translation(tor(0, .015, .735)) @ (TR @ Matrix.Rotation(look[0], 3, 'Z') @ Matrix.Rotation(look[1] + lean * .35, 3, 'X')).to_4x4())
    # Something on the thigh: a pouch and its strap.
    h, k, _ = legs[0]
    d = (k - h).normalized()
    out = Vector((1, 0, 0)) - d * d.x
    G = F @ look_at(h.lerp(k, .48) + out.normalized() * .125, out, -d)
    slab('fabric2', -.075, .075, -.11, .10, -.03, .045, G, .018)
    slab('dark', -.070, .070, .045, .105, .038, .052, G, .006)
    slab('steel', -.014, .014, .040, .060, .050, .057, G, .002)


def K_frame(o, d):
    """A frame at o whose z runs along d."""
    m = Vector(d).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
    return Matrix.Translation(Vector(o)) @ m


def look_at(o, n, v):
    """A plate's frame at o: out of it n, up v."""
    n, v = Vector(n).normalized(), Vector(v)
    v = (v - n * v.dot(n)).normalized()
    u = v.cross(n)
    o = Vector(o)
    return Matrix(((u.x, v.x, n.x, o.x), (u.y, v.y, n.y, o.y), (u.z, v.z, n.z, o.z), (0, 0, 0, 1)))


def trunk(T, accent):
    """The harness, the hard chest with its two valves, the pack with the air."""
    side_on = spin(math.pi / 2, 'X')      # x across, y up, z to the back of the frame: turned below
    C = T @ move(0, .150, .365) @ side_on @ spin(math.pi, 'Y')
    prism('dark', [(-.180, -.135), (.180, -.135), (.205, .03), (.170, .125), (-.170, .125), (-.205, .03)], -.06, .022, C)
    prism('white', [(-.150, .005), (-.085, -.028), (.085, -.028), (.150, .005), (.142, .098), (.060, .114), (-.060, .114), (-.142, .098)], .018, .050, C)
    prism('grey', [(-.070, .012), (.070, .012), (.056, .074), (-.056, .074)], .046, .058, C)
    slab('dark', -.062, .062, -.108, -.046, .018, .052, C, .010)
    box('cyan', (.040, .010, .002), C @ move(-.012, -.066, .053), 0)
    box(accent, (.016, .016, .006), C @ move(.040, -.090, .053), .003)
    for s in (-1, 1):
        tube('steel', (s * .125, -.075, .015), (s * .125, -.075, .046), .021, C, 18)
        tube('dark', (s * .125, -.075, .044), (s * .125, -.075, .052), .014, C, 18)
        hose('rubber', [T @ Vector((-s * .125, .200, .29)), T @ Vector((-s * .205, .215, .36)), T @ Vector((-s * .205, .12, .52)), T @ Vector((-s * .13, .03, .61))], .0125)
        # The straps, over the shoulder to the pack.
        P = [(.112, .185, .30), (.128, .178, .43), (.132, .105, .545), (.130, -.02, .585), (.125, -.13, .54)]
        rings = [[T @ Vector((s * (x + dx), y, z)) + (T.to_3x3() @ Vector((0, .010 if k < 2 else 0, .012 if k > 1 else 0))) * q for dx, q in ((-.026, 0), (.026, 0), (.026, 1), (-.026, 1))] for k, (x, y, z) in enumerate(P)]
        loft('dark', [[tuple(v) for v in r] for r in (rings if s > 0 else [r[::-1] for r in rings])], caps=True)
    # The belt.
    ring = lambda z, k: [tuple(T @ Vector((.212 * k * math.cos(a), .012 + .180 * k * math.sin(a), z))) for a in (i * math.tau / 32 for i in range(32))]
    loft('dark', [ring(.030, .96), ring(.030, 1.04), ring(.078, 1.04), ring(.078, .96)])
    box('steel', (.060, .014, .040), T @ move(0, .205, .054), .006)
    for x in (-.13, .13):
        box('fabric2', (.075, .055, .085), T @ move(x, .190, .030) @ spin(-x * 3.2), .014)
    # The pack.
    B = T @ move(0, -.235, .330) @ side_on     # z to the back
    slab('fabric2', -.205, .205, -.285, .245, -.10, .06, B, .030)
    prism('white', [(-.215, -.27), (.215, -.27), (.225, -.10), (.225, .20), (.185, .265), (-.185, .265), (-.225, .20), (-.225, -.10)], .02, .115, B)
    prism('white', [(-.150, -.235), (.150, -.235), (.168, -.06), (.120, .060), (-.120, .060), (-.168, -.06)], .10, .142, B)
    prism('grey', [(-.120, -.205), (.120, -.205), (.135, -.07), (.096, .032), (-.096, .032), (-.135, -.07)], .138, .149, B)
    slab('dark', -.055, .055, .115, .165, .11, .128, B, .010)
    box('green', (.022, .006, .003), B @ move(.022, .140, .129), 0)
    for s in (-1, 1):
        slab('dark', s * .185 - .022, s * .185 + .022, .10, .225, .10, .128, B, .008)
        box('warm', (.020, .009, .004), B @ move(s * .150, -.250, .117), .001)
        tube('grey', (s * .232, -.22, .015), (s * .232, .14, .015), .040, B, 18)
        tube('dark', (s * .232, .13, .015), (s * .232, .175, .015), .026, B, 16)


def helmet(H):
    """A shell open in front, a visor in a frame, two lamps on its brow."""
    tube('dark', (0, -.005, -.175), (0, -.005, -.125), .150, H, 34)
    tube('steel', (0, -.005, -.128), (0, -.005, -.112), .158, H, 34)
    tilt = Matrix.Rotation(-.10, 3, 'X')
    n = 40

    def ring(a, r, k=(1, 1, 1), push=0.0):     # round the way he looks; a: the angle from it
        P = []
        for i in range(n):
            t = i * math.tau / n
            w = 1 + .10 * math.sin(t) ** 2
            q = Vector((r * math.sin(a * w) * math.cos(t) * k[0], r * math.cos(a * w) * k[1] + push, r * math.sin(a * w) * math.sin(t) * k[2]))
            P.append(tuple(H @ (tilt @ q)))
        return P
    A = 1.05
    shell = [ring(A + (math.pi - .02 - A) * j / 13, .172, (1, 1.05, 1.06)) for j in range(14)]
    loft('white', shell, smooth=True, caps=False)
    loft('gold', [ring(.01 + (A - .01) * j / 10, .164, (1, 1.10, 1.05), .004) for j in range(11)], smooth=True)
    for a0, a1, r0, r1, m in ((A - .09, A + .10, .180, .183, 'white'), (A - .13, A - .06, .176, .181, 'dark')):
        loft(m, [ring(a1, r0 - .012, (1, 1.05, 1.06)), ring(a1, r1, (1, 1.05, 1.06)), ring((a0 + a1) / 2, r1 + .005, (1, 1.05, 1.06)), ring(a0, r1, (1, 1.05, 1.06)), ring(a0, r0 - .012, (1, 1.05, 1.06))])
    loft('grey', [ring(2.02, .171, (1, 1.05, 1.06)), ring(2.02, .178, (1, 1.05, 1.06)), ring(2.16, .178, (1, 1.05, 1.06)), ring(2.16, .171, (1, 1.05, 1.06))])
    for s in (-1, 1):
        tube('grey', (s * .160, -.025, -.01), (s * .184, -.025, -.01), .046, H, 26)
        tube('dark', (s * .182, -.025, -.01), (s * .190, -.025, -.01), .030, H, 26)
        L = H @ move(s * .118, .085, .150) @ spin(-.05, 'X')
        tube('dark', (0, -.045, 0), (0, .040, 0), .019, L, 18)
        tube('steel', (0, .036, 0), (0, .046, 0), .021, L, 18)
        tube('warm', (0, .044, 0), (0, .048, 0), .013, L, 18)


# ---- poses: each one is somebody's minute

def counting(F):
    """The driver: a palm over the visor against the low sun, the other hand on the belt; he counts the dark masts."""
    person(F, lean=-.05, twist=.10, hands=((.150, .235, 1.765), (-.285, .105, 1.045)), points=((-.85, .45, .10), (.75, .55, -.25)), backs=(Vector((0, .35, 1)), Vector((-.5, .2, .8))), feet=((.15, -.10, 0), (-.15, .09, 0)), toes=(-.35, .20),
           elbows=((1, .25, -.25), (-1, -.55, .1)), look=(.12, .05), curl=(.10, .55), accent='ochre', seed=1.3)


def at_bench(F):
    """Leans over the bench; a fuse in the left hand, a tool in the right one."""
    person(F, hips=(0, -.06, .95), lean=.34, twist=-.05, hands=((.150, .47, 1.085), (-.140, .50, 1.10)), points=((-.35, .85, -.35), (.45, .85, -.15)), feet=((.17, -.16, 0), (-.15, .12, 0)), toes=(-.25, .15), look=(.08, -.42),
           elbows=((1, -.4, -.2), (-1, -.4, -.2)), curl=(.85, .75), accent='army', seed=2.6)
    slab('ochre', -.042, .042, -.030, .030, -.065, .065, F @ move(-.050, .585, 1.105) @ spin(.4) @ spin(.5, 'X'), .012)
    tube('steel', (.095, .56, 1.075), (.010, .60, 1.120), .007, F, 10)
    tube('dark', (.155, .53, 1.045), (.090, .562, 1.078), .013, F, 12)


def lifting(F):
    """On one knee at the pallet, a tile of slag between the hands."""
    person(F, hips=(0, -.05, .53), lean=.30, hands=((.235, .47, .505), (-.235, .47, .505)), points=((-.12, .95, -.15), (.12, .95, -.15)), backs=(Vector((.95, 0, .3)), Vector((-.95, 0, .3))), feet=((.16, .34, 0), (-.15, -.62, 0)), toes=(-.10, .06), kneel=1,
           knees=((.10, .55, 1), (-.10, 1, -.35)), look=(0, -.45), elbows=((1, -.5, -.1), (-1, -.5, -.1)), curl=(.55, .55), accent='ochre', seed=4.1)


def at_plug(F):
    """Pushes a plug home with both hands, one foot on the frame."""
    person(F, hips=(0, .02, .93), lean=.20, twist=.05, hands=((.330, .46, 1.225), (.130, .47, 1.17)), points=((.75, .65, .05), (.80, .60, .1)), feet=((.17, -.20, 0), (-.13, .16, 0)), toes=(-.30, .12), look=(-.45, -.20),
           elbows=((1, -.35, -.5), (-1, -.35, -.5)), curl=(.95, .95), accent='ochre', seed=7.2)


def on_watch(F):
    """Stands with a hand on the harness and looks along the road; somebody has cut that cable."""
    person(F, lean=-.02, twist=-.22, hands=((.150, .200, 1.30), (-.330, .02, .93)), points=((-.8, .5, .3), (-.05, .35, -1)), backs=(Vector((.2, 1, .1)), Vector((-1, .1, 0))), feet=((.18, -.02, 0), (-.15, .05, 0)), toes=(-.40, .30),
           elbows=((1, -.3, -.6), (-1, -.4, .1)), look=(.55, .02), curl=(.75, .30), accent='army', seed=8.8)


def at_mast(F, own=False):
    """One hand holds the cover, the other pulls the fuse."""
    person(F, own=own, hips=(0, .02, .965), lean=.08, twist=-.06, hands=((.138, .495, 1.262), (-.560, .340, 1.27)), points=((0, 1, -.10), (-.35, .9, .02)), feet=((.15, -.12, 0), (-.13, .12, 0)), toes=(-.28, .18), look=(-.10, -.32),
           elbows=((1, -.45, -.5), (-1, -.5, -.4)), curl=(1.0, .60), accent='ochre', seed=5.7)
