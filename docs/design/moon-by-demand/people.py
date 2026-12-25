"""People in work suits for the drafts of the Moon: a black skin that bends in ribs, hard coloured shells over it, a pose that is a job.

A person stands in a frame F: y is where he looks, x his right hand, z up. The skin is melted into one body and ribbed
round its joints; the shells are faceted plates from parts.py.
"""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

import parts as K
from parts import box, cut, hose, lightbar, loft, move, prism, put, shell, slab, spin, tube, wrap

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


def melt(solids, voxel, soft=7):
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
    b.factor, b.iterations = .5, soft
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
        L = np.linalg.norm(np.array(b) - np.array(a))
        t = at[m]
        env = j0 * np.exp(-(t / .26) ** 2) + j1 * np.exp(-((1 - t) / .26) ** 2)
        s = np.sin(t * L * 210 + i + seed)          # ribs, close and even, where the limb bends
        out[m] = np.minimum(1, env) * np.sign(s) * np.abs(s) ** .5
    return V + N * (out * deep)[:, None], which, at


def crease(V, N, bones, deep, seed):
    """Cloth that is worn: creases run across a limb, uneven, most of them where it bends."""
    from mathutils import noise
    best, which, at = np.full(len(V), 1e9), np.zeros(len(V), int), np.zeros(len(V))
    for i, (a, b, *_, r) in enumerate(bones):
        a, d = np.array(a), np.array(b) - np.array(a)
        t = np.clip((V - a) @ d / (d @ d), 0, 1)
        q = np.linalg.norm(V - a - t[:, None] * d, axis=1) / r
        m = q < best
        best[m], which[m], at[m] = q[m], i, t[m]
    out = np.zeros(len(V))
    for k in range(len(V)):
        a, b, j0, j1, _ = bones[which[k]]
        a, b = Vector(a), Vector(b)
        u = (b - a).normalized()
        p = Vector(V[k])
        s = (p - a).dot(u)
        side = p - a - u * s
        t = at[k]
        env = .22 + j0 * math.exp(-(t / .30) ** 2) + j1 * math.exp(-((1 - t) / .30) ** 2)
        n = noise.noise(side * 9 + u * (s * 34 + 7 * noise.noise(side * 8)) + Vector((seed, which[k] * 3, 0)))
        out[k] = min(1.1, env) * (1 - abs(n) * 2.6)
    return V + N * (out * deep)[:, None]


def hand(F, wrist, toward, up, curl, side):
    """A glove: a palm, four fingers and a thumb. `toward` is where the fingers point, `up` the back of the hand."""
    y = Vector(toward).normalized()
    z = Vector(up)
    z = (z - y * z.dot(y)).normalized()
    x = y.cross(z)
    M = F @ Matrix(((x.x, y.x, z.x, wrist[0]), (x.y, y.y, z.y, wrist[1]), (x.z, y.z, z.z, wrist[2]), (0, 0, 0, 1)))
    tube('dark', (0, -.045, 0), (0, .012, 0), .044, M, 12)
    tube('slate', (0, -.032, 0), (0, -.014, 0), .050, M, 12)
    box('rubber', (.098, .105, .050), M @ move(0, .060, 0), .020)
    prism('slate', cut(.080, .078, .018, 0, .055), .018, .034, M)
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


def gloved(F, i, w, toward, up, curl):
    """The hand of body.py in a glove, put at the wrist w; without the body's file the plain one."""
    import body
    if not body.FILE[0]:
        return hand(F, w, toward, up, curl, 1 if i == 0 else -1)
    c = curl if isinstance(curl, (tuple, list)) else (curl * .92, curl, curl * 1.04, curl * 1.08)
    m = sum(c) / 4
    w = Vector(w)
    at_ = w + Vector((0, .0, .0))
    both = lambda q, o: (q, o) if i == 0 else (o, q)
    G, at = body.pose(hips=(0, 0, .97), hands=both(at_, Vector((-.3 if i == 0 else .3, .1, .9))), points=both(Vector(toward), None), backs=both(Vector(up), None), curl=both(c, (.4,) * 4), thumb=both((.32 - .55 * min(1, m), .20 + .35 * m), (.3, .3)), spread=.12 * max(0, 1 - m))
    W_, _, w0 = at['hand%d' % i]
    M = F @ Matrix.Translation(w - W_ @ w0)
    body.glove(M, G, i)
    d = Vector(toward).normalized()
    tube('dark', w - d * .050, w + d * .004, .041, F, 40)
    for k in range(3):
        tube('rubber', w - d * (.030 - k * .012), w - d * (.023 - k * .012), .0445 - k * .001, F, 40)


def person(F, hips=(0, 0, .97), lean=0.0, tilt=0.0, twist=0.0, hands=((.34, .16, .92), (-.34, .10, .90)), feet=((.13, -.04, 0), (-.14, .08, 0)), toes=(-.18, .22),
           look=(0.0, 0.0), elbows=((.6, -.7, -.3), (-.6, -.7, -.3)), knees=((.12, 1, 0), (-.12, 1, 0)), curl=(.35, .35), points=(None, None), backs=(None, None), accent=('ochre', 'slate'), kneel=None, seed=1.0, own=False):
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
    S = [ball(tor(0, 0, .36), (.185, .135, .215), TR), ball(tor(0, .005, .14), (.158, .125, .17), TR), ball(hip, (.172, .135, .125), Matrix.Rotation(twist * .4, 3, 'Z')), ball(tor(0, -.01, .50), (.15, .11, .10), TR)] if not own else []
    bones = [(tuple(hip), tuple(tor(0, 0, .5)), .5, .1, .24)]
    for a, e, w in arms:
        S.append(limb([(a, .082), (a.lerp(e, .45), .070), (e, .060), (e.lerp(w, .35), .062), (e.lerp(w, .9), .046)]))
        bones += [(tuple(a), tuple(e), .55, 1.0, .11), (tuple(e), tuple(w), 1.0, .5, .09)]
    for h, k, a in legs:
        if own:
            continue
        S.append(limb([(h, .112), (h.lerp(k, .45), .100), (k, .075), (k.lerp(a, .24), .082), (k.lerp(a, .5), .072)]))
        bones += [(tuple(h), tuple(k), .7, 1.0, .14), (tuple(k), tuple(a), 1.0, .3, .12)]
    V, N, Q = melt(S, .0095)
    V, which, at = fold(V, N, bones, .0042, seed)
    put('under', V, Q, F, True, own=.5)
    main, second = accent
    for i, (h, k, a) in enumerate(legs if not own else ()):
        side = 1 if i == 0 else -1
        yaw, sole = toes[i], Vector(feet[i])
        B = move(*sole) @ spin(yaw) @ (Matrix.Identity(4) if kneel != i else move(0, .20, .02) @ spin(-1.05, 'X') @ move(0, -.20, 0))
        at_ = lambda x, y, z: B @ Vector((x, y, z))
        fwd = (B.to_3x3() @ Vector((0, 1, 0)))
        # The boot: a dark foot, a cap on the toes, a clamp at the heel, a thick sole in two parts.
        v, n_, q = melt([limb([(k.lerp(a, .55), .070), (at_(0, -.02, .15), .064), (at_(0, -.03, .085), .062)]),
                         limb([(at_(0, -.055, .070), .052), (at_(0, .05, .070), .056), (at_(0, .135, .056), .050), (at_(0, .185, .050), .038)])], .010)
        put('under', v, q, F, True, own=.25)
        O = [(.050, -.120), (.060, -.05), (.052, .02), (.064, .11), (.056, .195), (.028, .235), (-.022, .235), (-.050, .195), (-.058, .11), (-.048, .02), (-.056, -.05), (-.046, -.120)]
        prism('rubber', O, 0, .026, F @ B)
        prism('slate', [(x * 1.03, y * 1.02) for x, y in O], .026, .040, F @ B)
        G = F @ B @ move(0, .150, .040) @ spin(math.pi / 2, 'X') @ spin(math.pi / 2, 'Y')
        prism(second, [(-.075, .0), (.085, .0), (.070, .040), (.010, .068), (-.075, .074)], -.058, .058, G)
        shell(F @ look_at(at_(0, -.108, .075), at_(0, -1, .1) - at_(0, 0, .1), at_(0, 0, 1) - at_(0, 0, 0)), cut(.085, .090, .020), .022, 'slate')
        # Shin and thigh: facets that leave the back of the leg free.
        shin = (fwd - (a - k).normalized() * fwd.dot((a - k).normalized())).normalized()
        wrap('dark', k, a, shin, .082, .070, 2.3, 8, .16, .93, .006, F)
        wrap(main, k, a, shin, .088, .074, 1.55, 5, .13, .84, .020, F)
        wrap(second, k, a, shin, .108, .092, .42, 2, .20, .66, .010, F)
        out = (Vector((side * .8, .62, 0)))
        wrap('dark', h, k, out, .108, .086, 1.9, 7, .14, .86, .006, F)
        wrap(main, h, k, out, .114, .090, 1.35, 4, .10, .80, .022, F)
        wrap(second, h, k, out, .136, .114, .40, 2, .30, .62, .009, F)
        tube('slate', h + Vector((side * .085, 0, .01)), h + Vector((side * .132, 0, .01)), .048, F, 6)
        tube('steel', h + Vector((side * .130, 0, .01)), h + Vector((side * .138, 0, .01)), .024, F, 12)
        # The knee: a hinge that shows, a cap in front of it.
        ax = ((h - k).normalized().cross((a - k).normalized()))
        ax = ax.normalized() if ax.length > .12 else shin.cross(Vector((0, 0, 1))).normalized()
        for q in (-1, 1):
            tube('slate', k + ax * q * .062, k + ax * q * .094, .043, F, 8)
            tube('steel', k + ax * q * .092, k + ax * q * .098, .018, F, 10)
        d = ((k - h).normalized() - (a - k).normalized())
        d = d.normalized() if d.length > .12 else shin
        shell(F @ look_at(k + d * .076, d, (h - a).normalized()), cut(.104, .128, (.034, .034, .022, .022)), .030, 'slate')
        slab(second, -.026, .026, -.030, -.020, .030, .034, F @ look_at(k + d * .076, d, (h - a).normalized()), .001)
    for i, (a, e, w) in enumerate(arms):
        side = 1 if i == 0 else -1
        d = (w - e).normalized()
        up = backs[i] or (Vector((0, 0, 1)) if abs(d.z) < .8 else Vector((side, .2, 0)))
        gloved(F, i, w, points[i] or d, up, curl[i])
        up = Vector(up)
        wrap('dark', e, w, up, .066, .052, 2.9, 9, .14, .97, .005, F)
        wrap(main, e, w, up, .070, .056, 1.75, 6, .20, .90, .017, F)
        wrap(second, e, w, up, .086, .072, .50, 2, .22, .52, .009, F)
        G = F @ look_at(e.lerp(w, .74) + (up - d * up.dot(d)).normalized() * .081, up, d)
        prism('black', cut(.050, .066, .012), .0, .006, G)
        if i == 1 and K.INK[0]:       # how long he may still breathe
            K.sheet('scr_wrist', G @ move(0, 0, .0072), .042, .054, 2.0)
        elif i == 1:
            prism('cyan', cut(.038, .012, .003, 0, .014), .005, .007, G)
            prism('cyan', cut(.024, .006, .001, -.007, -.006), .005, .007, G)
        for q in (-1, 1):       # the elbow, a hinge as at the knee
            ax = d.cross((a - e).normalized())
            ax = ax.normalized() if ax.length > .12 else Vector((side, 0, 0))
            tube('slate', e + ax * q * .046, e + ax * q * .070, .034, F, 8)
        out = (a - tor(0, 0, .38))
        out = (out - Vector((0, 0, out.z * .4))).normalized()
        wrap('dark', a, e, out, .080, .064, 1.7, 6, -.10, .64, .006, F)
        wrap(main, a, e, out, .088, .072, 1.25, 4, -.02, .60, .018, F)
        # The shoulder: a cap in two steps that stands off the body.
        P = F @ look_at(a + out * .070 + Vector((0, 0, .045)), (out + Vector((0, 0, .75))).normalized(), (a - e).normalized() + Vector((0, 0, .2)))
        shell(P, cut(.205, .190, (.030, .030, .062, .062)), .050, main, .022)
        shell(P @ move(0, -.018, .046), cut(.120, .070, .016), .016, second, .008)
    if own:
        return
    trunk(F @ Matrix.Translation(hip) @ TR.to_4x4(), main, second)
    helmet(F @ Matrix.Translation(tor(0, .012, .712)) @ (TR @ Matrix.Rotation(look[0], 3, 'Z') @ Matrix.Rotation(look[1] + lean * .35, 3, 'X')).to_4x4(), main, second)
    # On the thigh: a case with a clip.
    h, k, _ = legs[1]
    d = (k - h).normalized()
    out = Vector((-1, -.25, 0)) - d * (-d.x - .25 * d.y)
    G = F @ look_at(h.lerp(k, .36) + out.normalized() * .150, out, -d)
    shell(G, cut(.120, .150, .024), .062, 'slate')
    prism('dark', cut(.070, .030, .008, 0, .030), .06, .070, G)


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


def ring12(H, z, f, w, b, n=12, turn=0.0, dy=0.0):
    """A faceted ring: how far it goes ahead, aside and back."""
    P = []
    for i in range(n):
        t = turn + (i + .5) * math.tau / n
        c, q = math.cos(t), math.sin(t)
        P.append(tuple(H @ Vector((w * math.copysign(abs(q) ** .86, q), dy + (f if c > 0 else b) * math.copysign(abs(c) ** .86, c), z))))
    return P


def trunk(T, main, second):
    """The chest is one hard shell with a cut front; the belly bends; the pack stands off the back on its frame."""
    R_ = lambda z, f, w, b, dy=0.0: ring12(T, z, f, w, b, dy=dy)
    loft('dark', [R_(.150, .130, .165, .125), R_(.200, .165, .195, .135), R_(.330, .175, .205, .140)][::-1], caps=False)
    G_ = [R_(.560, .110, .150, .115), R_(.535, .150, .200, .135), R_(.430, .218, .222, .150), R_(.335, .222, .216, .150), R_(.262, .172, .196, .140), R_(.255, .150, .180, .130)]
    loft(main, K.dense(G_, 3, 4) if K.DETAIL[0] > 1 else G_)
    # A collar round the neck, open ahead.
    loft(second, [ring12(T, z, f, w, b, dy=-.012) for z, f, w, b in ((.640, .098, .152, .150), (.640, .118, .176, .172), (.560, .128, .190, .170), (.555, .100, .150, .130))])
    C = T @ look_at((0, .186, .385), (0, 1, .10), (0, -.10, 1))      # x to his left
    prism('dark', [(-.062, -.130), (.062, -.130), (.080, -.02), (.060, .150), (-.060, .150), (-.080, -.02)], -.02, .044, C)
    prism('slate', [(-.040, -.112), (.040, -.112), (.054, -.02), (.040, .130), (-.040, .130), (-.054, -.02)], .040, .058, C)
    lightbar(C @ move(0, .055, .050), .020, .090, 'warm', .010)
    prism('black', cut(.052, .040, .008, 0, -.062), .055, .062, C)
    prism('cyan', cut(.036, .006, .001, 0, -.056), .0615, .063, C)
    for s in (-1, 1):
        G = T @ look_at((s * .118, .196, .420), (s * .52, 1, .22), (0, -.2, 1))
        shell(G, cut(.118, .120, (.040, .012, .040, .012) if s < 0 else (.012, .040, .012, .040)), .020, main, .010)
        for i in range(3):
            prism('dark', [(-.030 + i * .022, -.034), (-.020 + i * .022, -.034), (-.004 + i * .022, -.008), (-.014 + i * .022, -.008)], .018, .0215, G)
        hose('rubber', [T @ Vector(p) for p in ((s * .080, .215, .30), (s * .150, .205, .235), (s * .205, .06, .235), (s * .165, -.14, .28))], .011)
    # The belly: plates that slide over each other; the belt and what hangs on it.
    for i in range(3):
        z = .085 + i * .036
        loft('slate' if i % 2 else 'dark', [R_(z + .030, .132, .150, .112), R_(z + .026, .146, .162, .122), R_(z + .004, .146, .162, .122), R_(z, .132, .150, .112)])
    loft('dark', [R_(.070, .150, .176, .135), R_(.066, .166, .190, .148), R_(.012, .166, .190, .148), R_(.008, .150, .176, .135)])
    shell(T @ look_at((0, .164, .038), (0, 1, 0), (0, 0, 1)), cut(.082, .064, .016), .020, second, .008)
    for x, y, a in ((.128, .128, -.72), (-.128, .128, .72), (-.186, -.02, 1.55)):
        shell(T @ move(x, y, .020) @ spin(a) @ look_at((0, 0, 0), (0, 1, 0), (0, 0, 1)), cut(.092, .100, .020), .056, 'slate', .012)
    # The pack: a bone, a shell, two bottles, plates that shed heat, a grip to drag a man by.
    B = T @ look_at((0, -.158, .345), (0, -1, 0), (0, 0, 1))
    prism('dark', cut(.300, .420, .060), -.03, .050, B)
    shell(B @ move(0, .035, .050), cut(.330, .330, (.030, .030, .085, .085)), .085, main, .024)
    shell(B @ move(0, .085, .130), cut(.200, .120, .030), .030, second, .012)
    for i in range(4):
        slab('dark', -.100, .100, -.090 + i * .034, -.074 + i * .034, .128, .150, B, .004)
    slab('ember', -.090, .090, -.094, -.092, .1295, .1305, B, 0)
    for s in (-1, 1):
        tube('slate', (s * .180, -.200, .060), (s * .214, .215, .085), .043, B, 8)       # the bottles stand up over the shoulders
        tube('dark', (s * .214, .210, .085), (s * .219, .275, .088), .028, B, 8)
        tube(second, (s * .192, -.060, .068), (s * .196, -.010, .071), .047, B, 8)
        prism(main, [(s * .150, .10), (s * .262, .16), (s * .286, .33), (s * .236, .36), (s * .150, .22)][::s], .02, .05, B)
        hose('rubber', [B @ Vector(p) for p in ((s * .218, .270, .088), (s * .205, .330, .050), (s * .140, .335, -.040), (s * .095, .295, -.105))], .012)
        lightbar(B @ move(s * .118, -.108, .125), .010, .050, 'warm', .012)
    tube('steel', (-.150, .19, .07), (-.175, .62, .12), .006, B, 6, .003)
    G = T @ look_at((.205, .120, .640), (.10, 1, .06), (0, 0, 1))       # a lamp that rides on the left shoulder
    prism('dark', cut(.070, .060, .014), -.09, .020, G)
    prism('slat', cut(.050, .016, .004, 0, .008), .019, .022, G)
    hose('steel', [(-.060, .205, .110), (-.060, .240, .120), (.060, .240, .120), (.060, .205, .110)], .009, B, 8, 4)


def helmet(H, main, second):
    """Cut out of planes: a skull, a ridge over it, a jaw, a pane that is bent in three, lamps that are slits."""
    n = 14
    Z = ((-.135, .085, .100, .105), (-.100, .128, .118, .128), (-.030, .160, .134, .150), (.050, .164, .138, .158), (.110, .138, .120, .142), (.150, .090, .082, .100), (.166, .040, .036, .046))
    ring = lambda q, k=0.0: ring12(H, q[0], q[1] + k, q[2] + k, q[3] + k, n)
    tube('dark', (0, -.008, -.185), (0, -.008, -.120), .108, H, 20)
    tube('slate', (0, -.008, -.150), (0, -.008, -.130), .122, H, 20)
    G_ = [ring(q) for q in Z[::-1]]
    loft(main, K.dense(G_, 4, 4) if K.DETAIL[0] > 1 else G_, caps=True)
    # The pane goes round the front; its frame is a dark step.
    def band(z0, z1, i0, i1, k, m, taper=0.0):
        S = []
        for i in range(i0, i1 + 1):
            t = (i + .5) * math.tau / n
            c, q = math.cos(t), math.sin(t)
            P = []
            e = min(i - i0, i1 - i) == 0
            for z in (z0 + (taper if e else 0), z1 - (taper * .8 if e else 0)):
                j = max(a for a in range(len(Z) - 1) if Z[a][0] <= z + 1e-6)
                u = (z - Z[j][0]) / (Z[j + 1][0] - Z[j][0])
                f, w, b = (Z[j][x] + (Z[j + 1][x] - Z[j][x]) * u for x in (1, 2, 3))
                for g in (k, -.012):
                    P.append((w + g) * math.copysign(abs(q) ** .86, q))
                    P.append(((f if c > 0 else b) + g) * math.copysign(abs(c) ** .86, c))
                    P.append(z)
            a0, b0, a1, b1 = P[0:3], P[3:6], P[6:9], P[9:12]
            S.append([tuple(H @ Vector(v)) for v in (a0, a1, b1, b0)])
        loft(m, S, closed=True, caps=True)
    band(-.070, .088, -3, 2, .012, 'dark', .040)
    band(-.052, .070, -3, 2, .018, 'visor', .046)
    band(-.064, -.057, -1, 0, .019, 'cyan')
    band(.086, .116, -2, 1, .024, second)
    band(-.132, -.076, -2, 1, .026, 'slate')
    band(-.118, -.094, -1, 0, .036, 'dark')
    prism(second, [(.150, .100), (.118, .152), (.030, .184), (-.080, .176), (-.150, .118), (-.150, .080), (-.060, .140), (.050, .150), (.120, .118)], -.022, .022, H @ spin(math.pi / 2, 'X') @ spin(math.pi / 2, 'Y'))
    for s in (-1, 1):
        G = H @ look_at((s * .134, -.018, .004), (s, -.05, 0), (0, 0, 1))
        shell(G, cut(.098, .112, .028), .026, 'slate', .010)
        prism('dark', cut(.040, .040, .012), .024, .032, G)
        L = H @ look_at((s * .118, .098, .094), (s * .42, 1, 0), (0, 0, 1))
        prism('dark', cut(.062, .032, .008), -.03, .020, L)
        prism('warm', cut(.044, .012, .003), .019, .022, L)
    slab('dark', -.030, .030, .148, .176, -.118, -.098, H, .005)


# ---- poses: each one is somebody's minute

def counting(F):
    """The driver: a palm over the visor against the low sun, the other hand on the belt; he counts the dark masts."""
    person(F, lean=-.05, twist=.10, hands=((.150, .235, 1.765), (-.285, .105, 1.045)), points=((-.85, .45, .10), (.75, .55, -.25)), backs=(Vector((0, .35, 1)), Vector((-.5, .2, .8))), feet=((.15, -.10, 0), (-.15, .09, 0)), toes=(-.35, .20),
           elbows=((1, .25, -.25), (-1, -.55, .1)), look=(.12, .05), curl=(.10, .55), accent=('ochre', 'slate'), seed=1.3)


def at_bench(F):
    """Leans over the bench; a fuse in the left hand, a tool in the right one."""
    person(F, hips=(0, -.06, .95), lean=.34, twist=-.05, hands=((.150, .47, 1.085), (-.140, .50, 1.10)), points=((-.35, .85, -.35), (.45, .85, -.15)), feet=((.17, -.16, 0), (-.15, .12, 0)), toes=(-.25, .15), look=(.08, -.42),
           elbows=((1, -.4, -.2), (-1, -.4, -.2)), curl=(.85, .75), accent=('army', 'white'), seed=2.6)
    slab('ochre', -.042, .042, -.030, .030, -.065, .065, F @ move(-.050, .585, 1.105) @ spin(.4) @ spin(.5, 'X'), .012)
    tube('steel', (.095, .56, 1.075), (.010, .60, 1.120), .007, F, 10)
    tube('dark', (.155, .53, 1.045), (.090, .562, 1.078), .013, F, 12)


def lifting(F):
    """On one knee at the pallet, a tile of slag between the hands."""
    person(F, hips=(0, -.05, .53), lean=.30, hands=((.235, .47, .505), (-.235, .47, .505)), points=((-.12, .95, -.15), (.12, .95, -.15)), backs=(Vector((.95, 0, .3)), Vector((-.95, 0, .3))), feet=((.16, .34, 0), (-.15, -.62, 0)), toes=(-.10, .06), kneel=1,
           knees=((.10, .55, 1), (-.10, 1, -.35)), look=(0, -.45), elbows=((1, -.5, -.1), (-1, -.5, -.1)), curl=(.55, .55), accent=('white', 'ochre'), seed=4.1)


def at_plug(F):
    """Pushes a plug home with both hands, one foot on the frame."""
    person(F, hips=(0, .02, .93), lean=.20, twist=.05, hands=((.300, .47, 1.47), (.120, .49, 1.37)), points=((.35, .95, .05), (.45, .90, .1)), feet=((.17, -.20, 0), (-.13, .16, 0)), toes=(-.30, .12), look=(-.45, -.20),
           elbows=((1, -.35, -.5), (-1, -.35, -.5)), curl=(.95, .95), accent=('ochre', 'slate'), seed=7.2)


def on_watch(F):
    """Stands with a hand on the harness and looks along the road; somebody has cut that cable."""
    person(F, lean=-.02, twist=-.22, hands=((.150, .200, 1.30), (-.330, .02, .93)), points=((-.8, .5, .3), (-.05, .35, -1)), backs=(Vector((.2, 1, .1)), Vector((-1, .1, 0))), feet=((.18, -.02, 0), (-.15, .05, 0)), toes=(-.40, .30),
           elbows=((1, -.3, -.6), (-1, -.4, .1)), look=(.55, .02), curl=(.75, .30), accent=('army', 'white'), seed=8.8)


def at_mast(F, own=False):
    """One hand holds the cover, the other pulls the fuse."""
    person(F, own=own, hips=(0, .02, .965), lean=.08, twist=-.06, hands=((.138, .495, 1.262), (-.560, .340, 1.27)), points=((0, 1, -.10), (-.35, .9, .02)), feet=((.15, -.12, 0), (-.13, .12, 0)), toes=(-.28, .18), look=(-.10, -.32),
           elbows=((1, -.45, -.5), (-1, -.5, -.4)), curl=(1.0, .60), accent=('ochre', 'slate'), seed=5.7)


def climbing(F):
    """Up the ladder: both hands on the rails, one foot on the next rung."""
    person(F, hips=(0, -.04, .98), lean=.06, twist=.10, hands=((.285, .30, 1.62), (-.285, .33, 1.26)), points=((.0, .5, .85), (.0, .5, .85)), backs=(Vector((1, .1, .1)), Vector((-1, .1, .1))), feet=((.11, .13, .0), (-.11, .20, .27)), toes=(-.05, .05),
           knees=((.1, 1, .1), (-.15, 1, .3)), elbows=((1, -.4, -.6), (-1, -.4, -.6)), look=(.0, .28), curl=(1.0, 1.0), accent=('white', 'ochre'), seed=9.4)


def filling(F):
    """At the shelter's wall: one hand on the valve, the hose of air goes from the wall over his shoulder into the pack."""
    person(F, lean=.03, twist=-.10, hands=((.170, .40, 1.36), (-.120, .47, 1.62)), points=((-.1, 1, .1), (.1, 1, .2)), feet=((.16, -.08, 0), (-.14, .06, 0)), toes=(-.30, .20), look=(.12, .10),
           elbows=((1, -.3, -.6), (-1, -.3, -.6)), curl=(.9, .9), accent=('army', 'white'), seed=6.6)


def walking(F, accent=('white', 'ochre')):
    """On his way with a case in the hand."""
    person(F, hips=(0, 0, .95), lean=.07, hands=((.33, .06, .86), (-.30, .26, 1.02)), points=((0, .1, -1), (.1, .8, -.4)), feet=((.11, .34, .03), (-.11, -.36, .07)), toes=(-.10, .10), knees=((.1, 1, .1), (-.1, 1, 0)), look=(.05, .02),
           elbows=((.5, -1, 0), (-.5, -1, 0)), curl=(1.1, .4), accent=accent, seed=3.9)


def raking(F):
    """At the wheel: a long bar in both hands, he breaks a tile that has stuck out of its mould. His weight is on the back foot."""
    person(F, hips=(0, -.10, .92), lean=.22, twist=-.35, hands=((.250, .30, 1.10), (-.120, .56, 1.02)), points=((-.6, .7, -.2), (.7, .6, -.2)), feet=((.20, -.34, 0), (-.14, .22, 0)), toes=(-.60, .10), look=(.25, -.22),
           elbows=((1, -.6, -.1), (-1, -.2, -.6)), curl=(1.1, 1.1), accent=('ochre', 'slate'), seed=12.1)
    a, b = Vector((.62, -.10, 1.30)), Vector((-.62, 1.75, .74))
    tube('steel', a, b, .016, F, 10)
    tube('dark', a, a.lerp(b, .22), .022, F, 10)
    slab('slate', -.05, .05, -.02, .02, -.09, .03, F @ Matrix.Translation(b), .006)


def stamping(F, own=False):
    """He leans over the line and presses his mark into a tile while it is still soft."""
    person(F, own=own, hips=(0, -.08, .95), lean=.36, twist=.12, hands=((.140, .42, .94), (-.300, .36, 1.00)), points=((-.12, .55, -.85), (.1, .9, -.3)), backs=(Vector((.35, .8, .5)), Vector((-.4, 0, .9))), feet=((.16, -.20, 0), (-.16, .08, 0)), toes=(-.30, .15),
           look=(-.05, -.50), elbows=((1, -.3, .2), (-1, -.4, -.3)), curl=(1.1, .4), accent=('white', 'ochre'), seed=13.7)
    G = F @ move(.110, .510, .812)
    tube('steel', (0, 0, .0), (0, 0, .13), .013, G, 10)
    tube('dark', (0, 0, .07), (0, 0, .17), .021, G, 12)
    shell(G @ move(0, 0, -.022), cut(.110, .085, .014), .024, 'slate', .005)


# ---- out of the suit: overalls, a quilted vest, a knitted cap

def bare_hand(F, wrist, toward, up, curl, side, fine=.0036):
    """The same hand without the glove, melted into one skin. curl: one number, or one for each finger."""
    y = Vector(toward).normalized()
    z = Vector(up)
    z = (z - y * z.dot(y)).normalized()
    x = y.cross(z)
    M = Matrix(((x.x, y.x, z.x, wrist[0]), (x.y, y.y, z.y, wrist[1]), (x.z, y.z, z.z, wrist[2]), (0, 0, 0, 1)))
    S = [limb([(M @ Vector((0, -.060, 0)), .027), (M @ Vector((0, .0, 0)), .025)]), ball(M @ Vector((0, .048, -.002)), (.043, .056, .0185), M.to_3x3()), ball(M @ Vector((-side * .026, .028, -.010)), (.018, .034, .016), M.to_3x3())]
    for i in range(4):
        q = curl[i] if isinstance(curl, tuple) else curl
        px = (-.0325 + i * .0215)
        l0 = (.92, 1.04, 1.0, .84)[i if side > 0 else 3 - i]
        p, a, P = Vector((px, .092 + (.004 if 0 < i < 3 else 0), 0)), .06, []
        P.append((M @ Vector((px * .9, .070, 0)), .0110))
        for k, l in enumerate((.042, .027, .022)):
            P.append((M @ p, .0104 - k * .0008))
            a += q * (.75, 1.0, .7)[k]
            p = p + Vector(((px * .3) * (1 - min(1, q)), math.cos(a), -math.sin(a))) * l * l0
        P.append((M @ p, .0080))
        S.append(limb(P, 12))
    q = curl[4] if isinstance(curl, tuple) else curl
    p, P = Vector((-side * .036, .020, -.008)), []
    for k, l in enumerate((.036, .030, .024)):
        P.append((M @ p, .0125 - k * .0012))
        a = .25 + q * .45 * k
        p = p + Vector((-side * math.cos(a) * .75, .72, -math.sin(a) * .7)).normalized() * l
    P.append((M @ p, .0088))
    S.append(limb(P, 12))
    v, n_, f = melt(S, fine, 3)
    put('face', v, f, F, True, own=.5)


def soft(F, hips=(0, 0, .57), lean=0.0, tilt=0.0, twist=0.0, hands=((.2, .35, .8), (-.2, .35, .8)), feet=((.12, .40, 0), (-.12, .40, 0)), toes=(-.1, .1), look=(0.0, 0.0), elbows=((1, -.4, -.5), (-1, -.4, -.5)), knees=((.15, .6, 1), (-.15, .6, 1)),
         points=(None, None), backs=(None, None), curl=(.5, .5), cloth='overall', vest='vest', cap='knit', beard=True, seed=1.0, own=False, fine=.0036, seat=.22, thumb=((-.5, .25), (-.5, .25))):
    """A person as at home: same bones as in the suit."""
    import body
    if body.FILE[0]:
        P = dict(hips=tuple(hips), lean=lean, tilt=tilt, twist=twist, hands=hands, feet=feet, toes=toes, look=look, elbows=elbows, knees=knees, points=points, backs=backs, curl=tuple(tuple(c[:4]) if isinstance(c, tuple) else c for c in curl), seat=seat, thumb=thumb)
        import hashlib
        key = hashlib.md5(repr([(k, [[round(float(q), 4) for q in w] if hasattr(w, '__len__') else round(float(w), 4) if w is not None else None for w in v] if hasattr(v, '__len__') else round(float(v), 4)) for k, v in sorted(P.items())]).encode()).hexdigest()[:10]
        return body.man(F, key, P, cap, beard, vest, cloth, own)
    hip = Vector(hips)
    TR = Matrix.Rotation(twist, 3, 'Z') @ Matrix.Rotation(-lean, 3, 'X') @ Matrix.Rotation(tilt, 3, 'Y')
    tor = lambda x, y, z: hip + TR @ Vector((x, y, z))
    sh = [tor(.176, 0, .435), tor(-.176, 0, .435)]
    hp = [hip + Vector((.095, .02, -.02)), hip + Vector((-.095, .02, -.02))]
    arms = [(sh[i], *bend(sh[i], hands[i], UPPER, FORE, elbows[i])) for i in (0, 1)]
    legs = [(hp[i], *bend(hp[i], Vector(feet[i]) + Vector((0, 0, .10)), THIGH, SHIN, knees[i])) for i in (0, 1)]
    S = [ball(tor(0, 0, .34), (.160, .112, .205), TR), ball(tor(0, .012, .13), (.142, .112, .17), TR), ball(hip + Vector((0, 0, .01)), (.160, .125, .110), Matrix.Rotation(twist * .4, 3, 'Z')), ball(tor(0, -.005, .45), (.165, .084, .075), TR), limb([(tor(-.15, 0, .465), .052), (tor(0, -.012, .515), .062), (tor(.15, 0, .465), .052)])] if not own else []
    bones = [(tuple(hip), tuple(tor(0, 0, .5)), .5, .1, .20)]
    for a, e, w in arms:      # sleeves rolled up below the elbow
        S.append(limb([(a, .060), (a.lerp(e, .45), .055), (e, .049), (e.lerp(w, .26), .050), (e.lerp(w, .32), .052)]))
        bones += [(tuple(a), tuple(e), .6, 1.0, .08), (tuple(e), tuple(w), 1.0, .2, .07)]
    for h, k, a in legs if not own else ():
        S.append(limb([(h, .092), (h.lerp(k, .45), .080), (k, .062), (k.lerp(a, .24), .066), (k.lerp(a, .75), .056)]))
        bones += [(tuple(h), tuple(k), .8, 1.0, .11), (tuple(k), tuple(a), 1.0, .5, .09)]
    V, N, Q = melt(S, .0085)
    V = crease(V, N, bones, .0075, seed)
    put(cloth, V, Q, F, True, own=.5)
    for i, (a, e, w) in enumerate(arms):
        side = 1 if i == 0 else -1
        d = (w - e).normalized()
        c = e.lerp(w, .33)
        tube(cloth, c - d * .022, c + d * .018, .056, F, 24)
        tube(cloth, c - d * .008, c + d * .026, .053, F, 24)
        v, n_, q = melt([limb([(e.lerp(w, .25), .042), (e.lerp(w, .5), .040), (e.lerp(w, .85), .030), (w, .026)])], .006, 3)
        put('face', v, q, F, True, own=.5)
        bare_hand(F, w, points[i] or d, backs[i] or Vector((0, 0, 1)), curl[i], side, fine)
    if own:
        return
    for i, (h, k, a) in enumerate(legs):       # soft boots, their tops turned down
        B = move(*feet[i]) @ spin(toes[i])
        q_ = lambda x, y, z: B @ Vector((x, y, z))
        v, n_, q = melt([limb([(k.lerp(a, .72), .060), (q_(0, -.02, .12), .052), (q_(0, -.03, .06), .050)]), limb([(q_(0, -.05, .050), .044), (q_(0, .06, .050), .046), (q_(0, .17, .040), .036)])], .008, 5)
        put('padding2', v, q, F, True, own=.4)
        prism('rubber', [(.044, -.10), (.050, .02), (.052, .12), (.030, .21), (-.026, .21), (-.050, .12), (-.046, .02), (-.042, -.10)], 0, .018, F @ B)
        c, d = k.lerp(a, .70), (a - k).normalized()
        tube('padding2', c - d * .03, c + d * .03, .069, F, 20, .066)
    if vest:
        v, n_, q = melt([ball(tor(0, -.004, .33), (.178, .134, .205), TR), ball(tor(0, .012, .15), (.166, .138, .13), TR), ball(tor(0, -.012, .45), (.150, .094, .075), TR)], .0085, 5)
        up = np.array(TR @ Vector((0, 0, 1)))
        h_ = (v - np.array(hip)) @ up
        v = v + n_ * (np.abs(np.sin(h_ * math.pi / .062)) ** .45 * .013 - .010)[:, None]
        put(vest, v, q, F, True, own=.5)
        loft('padding2', [ring12(F @ Matrix.Translation(hip) @ TR.to_4x4(), z, f, w, b, 20, dy=-.012) for z, f, w, b in ((.545, .058, .066, .062), (.545, .072, .080, .076), (.490, .086, .104, .092), (.490, .060, .080, .070))], smooth=True)
    bare_head(F @ Matrix.Translation(tor(0, .024, .640)) @ (TR @ Matrix.Rotation(look[0], 3, 'Z') @ Matrix.Rotation(look[1] + lean * .5, 3, 'X')).to_4x4(), cap, beard)


def bare_head(H, cap='knit', beard=True):
    """Seen from three steps away, mostly from behind: a skull, a nose, ears, a beard, a cap pulled down."""
    v3 = Vector
    S = [ball((0, -.004, .030), (.076, .096, .100)), ball((0, .036, -.052), (.054, .056, .058)), ball((0, .066, -.082), (.030, .026, .022)), ball((0, .066, .018), (.056, .030, .018)),
         limb([(v3((0, .086, .008)), .010), (v3((0, .104, -.018)), .0135), (v3((0, .100, -.028)), .015)], 12), limb([(v3((0, -.020, -.15)), .054), (v3((0, -.014, -.07)), .052)]), ball((0, .070, -.052), (.026, .024, .010))]
    for s in (-1, 1):
        S += [ball((s * .078, -.012, -.004), (.009, .020, .031)), ball((s * .036, .058, -.020), (.022, .018, .018))]
    v, n, f = melt(S, .0042, 5)
    put('face', v, f, H, True, own=.5)
    for s in (-1, 1):
        q, g = ball((s * .030, .083, .000), (.0125, .010, .0060), n=14, m=8)
        put('hair', q, g, H, True)
        hose('hair', [(s * .012, .096, .019), (s * .030, .097, .024), (s * .050, .083, .018)], .0045, H, 6, 5)
    if beard:
        v, n, f = melt([ball((0, .034, -.062), (.061, .066, .058)), ball((0, .072, -.092), (.036, .030, .028)), ball((-.060, .012, -.030), (.014, .022, .042)), ball((.060, .012, -.030), (.014, .022, .042))], .0045, 4)
        w = v[:, 2] + .55 * np.maximum(0, v[:, 1] - .070)
        k = np.array([noise_(p) for p in v])
        keep = w < -.030 + k * .010
        put('hair', v + n * (k * .004)[:, None], [q for q in f if all(keep[i] for i in q)], H, True, own=.5)
        hose('hair', [(-.034, .086, -.050), (-.012, .104, -.040), (.012, .104, -.040), (.034, .086, -.050)], .0075, H, 8, 6)
    if cap:
        n_, R_ = 72, []
        for z, q in ((.030, 1.10), (.022, 1.14), (.030, 1.175), (.058, 1.175), (.066, 1.15), (.069, 1.09), (.090, 1.06), (.112, .97), (.130, .82), (.143, .62), (.151, .38), (.154, .12)):
            k = 1
            R_.append([((.078 * q * k + .0022 * (i % 2)) * math.sin(i * math.tau / n_), -.006 + (.097 * q * k + .0022 * (i % 2)) * math.cos(i * math.tau / n_), z + .010 * math.cos(i * math.tau / n_) - .004) for i in range(n_)])
        loft(cap, R_[::-1], H, smooth=True, caps=True)


def noise_(p):
    from mathutils import noise
    return noise.noise(Vector((float(p[0]) * 90, float(p[1]) * 90, float(p[2]) * 90)))


def at_table(F, z):
    """The driver on his break, on a stool at a board z high: a mug in both hands, he looks out of the window."""
    soft(F, hips=(0, -.02, .575), lean=.20, twist=-.10, hands=((.080, .35, z + .040), (-.080, .35, z + .040)), points=((-.12, .95, .10), (.12, .95, .10)), backs=(Vector((.98, -.1, .25)), Vector((-.98, -.1, .25))), feet=((.17, .34, 0), (-.16, .26, 0)),
         toes=(-.25, .20), look=(.12, .06), elbows=((1, .05, -.7), (-1, .05, -.7)), curl=((.68, .70, .74, .78), (.68, .70, .74, .78)), thumb=((-.7, .0), (-.7, .0)), seed=2.2)
    import haul
    haul.mug(F @ move(0, .480, z + .012) @ spin(1.57), 'enamel')
    haul.steam(F @ move(0, .480, z + .11))


def own_hands(F, z):
    """The same minute from his own eyes: only the arms."""
    soft(F, hips=(0, -.02, .575), lean=.20, twist=-.10, hands=((.080, .435, z + .040), (-.080, .435, z + .040)), points=((-.12, .95, .10), (.12, .95, .10)), backs=(Vector((.98, -.1, .25)), Vector((-.98, -.1, .25))), feet=((.17, .34, 0), (-.16, .26, 0)),
         toes=(-.25, .20), look=(.12, .06), elbows=((1, .05, -.7), (-1, .05, -.7)), curl=((.68, .70, .74, .78), (.68, .70, .74, .78)), thumb=((-.7, .0), (-.7, .0)), seed=2.2, own=True)
    import haul
    haul.mug(F @ move(0, .565, z + .012) @ spin(1.57), 'enamel')
    haul.steam(F @ move(0, .565, z + .11))


def sitting(F, cloth='overall', vest='vest', cap='knit', seed=1.0, look=(0.0, 0.0)):
    """On a bench at a table: elbows on it."""
    soft(F, hips=(0, 0, .56), lean=.26, hands=((.10, .42, .84), (-.16, .38, .80)), points=((-.5, .6, .3), (.6, .8, 0)), feet=((.14, .34, 0), (-.14, .28, 0)), look=look, curl=(.6, .4), cloth=cloth, vest=vest, cap=cap, seed=seed, beard=seed % 2 < 1)
