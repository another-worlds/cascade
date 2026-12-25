"""A man with a face and ten fingers: the body of make_body.py put into a pose, and the clothes that fall on it as cloth does.

A person stands in a frame F: y is where he looks, x his right hand, z up. A pose is the same words as in people.py: hips, lean, twist,
hands, feet, elbows, knees, look, curl. Sides: 0 right, 1 left. The clothes are simulated from the straight stand to the pose, so the folds are where the body bends.
"""
import math
import os
import random

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector, noise
from mathutils.bvhtree import BVHTree

import parts as K
from parts import dense, hose, loft, move, put, spin, tube

FILE = ['']            # where body.npz lies
_D = {}
V3 = Vector


def data():
    if not _D:
        z = np.load(FILE[0])
        _D.update({k: z[k] for k in z.files})
        _D['ix'] = {str(n): i for i, n in enumerate(_D['names'])}
        w = np.zeros(len(_D['v']))
        np.add.at(w, _D['wi'], _D['wk'])
        _D['wk'] = _D['wk'] / w[_D['wi']]
    return _D


def J(name, tail=False):
    d = data()
    return V3(d['tail' if tail else 'head'][d['ix'][name]])


def bend(a, b, l1, l2, pole):
    d = b - a
    L = min(d.length, (l1 + l2) * .998)
    u = d.normalized()
    b = a + u * L
    k = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    h = math.sqrt(max(0, l1 * l1 - k * k))
    p = V3(pole)
    p = (p - u * p.dot(u)).normalized()
    return a + u * k + p * h, b


def basis(y, z):
    """A rotation whose second axis is y and whose third leans to z."""
    y = V3(y).normalized()
    z = V3(z)
    z = (z - y * z.dot(y)).normalized()
    x = y.cross(z)
    return Matrix((x, y, z)).transposed()


def about(p, R, q=None):
    """Turn by R round p, then carry p to q."""
    return Matrix.Translation(q if q is not None else p) @ R.to_4x4() @ Matrix.Translation(-p)


STAND = dict(hips=None, lean=0.0, tilt=0.0, twist=0.0, look=(0.0, 0.0), jaw=0.0)


def pose(hips, lean=0.0, tilt=0.0, twist=0.0, hands=None, feet=None, toes=(-.1, .1), look=(0.0, 0.0), elbows=((1, -.4, -.5), (-1, -.4, -.5)), knees=((.15, .6, 1), (-.15, .6, 1)), points=(None, None), backs=(None, None), curl=(.4, .4), thumb=((.3, .3), (.3, .3)),
         spread=.0, seat=0.0, t=1.0):
    """For each bone the matrix that carries it from the stand to the pose. t: how far on the way from one to the other (for the cloth)."""
    d = data()
    ix, par = d['ix'], d['parent']
    G = [None] * len(par)
    S = lambda a, b: a + (b - a) * t
    hip0 = (J('upperleg01.L') + J('upperleg01.R')) / 2
    hip = hip0.lerp(V3(hips), t)
    back = Matrix.Rotation(twist * t * .35, 3, 'Z') @ Matrix.Rotation((seat - lean * .35) * t, 3, 'X') @ Matrix.Rotation(tilt * t * .5, 3, 'Y')
    root = about(hip0, back, hip)
    for b in ('root', 'pelvis.L', 'pelvis.R'):
        G[ix[b]] = root
    M = root
    turn = Matrix.Rotation(twist * t * .13, 3, 'Z') @ Matrix.Rotation((-lean * .65 - seat) * t / 5, 3, 'X') @ Matrix.Rotation(tilt * t * .1, 3, 'Y')
    for b in ('spine05', 'spine04', 'spine03', 'spine02', 'spine01'):
        M = M @ about(J(b), turn)
        G[ix[b]] = M
    chest = M
    n = Matrix.Rotation(look[0] * t / 4, 3, 'Z') @ Matrix.Rotation((look[1] + lean * .55) * t / 4, 3, 'X')
    for b in ('neck01', 'neck02', 'neck03', 'head'):
        M = M @ about(J(b), n)
        G[ix[b]] = M
    where = {'head': M.copy(), 'chest': chest.copy(), 'hips': root.copy()}
    for i, s in enumerate(('R', 'L')):
        side = 1 if i == 0 else -1
        # The arm. Its straight stand is the one of the data; the hand's own frame there: fingers, back.
        s0, e0, w0 = J('upperarm01.' + s), J('lowerarm01.' + s), J('wrist.' + s)
        m0 = (J('finger3-1.' + s) - w0).normalized()
        a0 = (J('finger2-1.' + s) - J('finger5-1.' + s)).normalized()          # to the forefinger
        n0 = (m0.cross(a0) * side).normalized()                                # the back of the hand
        l1, l2 = (e0 - s0).length, (w0 - e0).length
        T_ = V3(hands[i]) if hands else w0
        toward = V3(points[i]) if points[i] else None
        lift = (T_ - s0)
        q = Matrix.Rotation(-side * max(-.12, min(.30, .35 * (lift.z + .25))) * t, 3, 'Y') @ Matrix.Rotation(side * max(-.1, min(.35, .5 * (lift.y - .1))) * t, 3, 'Z')
        clav = chest @ about(J('clavicle.' + s), q)
        G[ix['clavicle.' + s]] = clav
        G[ix['shoulder01.' + s]] = clav
        sh = clav @ s0
        w = (chest @ w0).lerp(T_, t) if t < 1 else T_
        pole0 = (chest.to_3x3() @ (e0 - (s0 + w0) / 2))
        pole = pole0.normalized().lerp(V3(elbows[i]).normalized(), t)
        e, w = bend(sh, w, l1, l2, pole)
        r0 = basis(e0 - s0, (e0 - s0).cross(w0 - e0))
        nn = (e - sh).cross(w - e)
        if nn.length < 1e-5:
            nn = (e - sh).cross(pole)
        full = basis(e - sh, nn) @ r0.transposed()
        swing = ((clav.to_3x3() @ (e0 - s0)).rotation_difference(e - sh)).to_matrix() @ clav.to_3x3()
        half = swing.to_quaternion().slerp(full.to_quaternion(), .5).to_matrix()
        G[ix['upperarm01.' + s]] = about(s0, half, sh)
        G[ix['upperarm02.' + s]] = about(s0, full, sh)
        f0 = basis(w0 - e0, (e0 - s0).cross(w0 - e0))
        fore = basis(w - e, nn) @ f0.transposed()
        G[ix['lowerarm01.' + s]] = about(e0, fore, e)
        free = fore @ basis(m0, n0)
        if toward is not None:
            up = V3(backs[i]) if backs[i] else V3((0, 0, 1))
            want = basis(toward, up)
            hq = free.to_quaternion().slerp(want.to_quaternion(), t).to_matrix()
        else:
            hq = free
        H = hq @ basis(m0, n0).transposed()
        # The turn of the hand is shared by the lower half of the forearm.
        rel = fore.transposed() @ H
        ax = (w0 - e0).normalized()
        qq = rel.to_quaternion()
        tw = Quaternion((qq.w, *(ax * V3((qq.x, qq.y, qq.z)).dot(ax))))
        tw = tw.normalized() if tw.magnitude > 1e-6 else Quaternion()
        G[ix['lowerarm02.' + s]] = about(e0, fore @ Quaternion().slerp(tw, .6).to_matrix(), e)
        W_ = about(w0, H, w)
        G[ix['wrist.' + s]] = W_
        for k in range(1, 5):
            G[ix['metacarpal%d.%s' % (k, s)]] = W_
        c = curl[i] if isinstance(curl[i], (tuple, list)) else (curl[i],) * 4
        for k in range(2, 6):
            base = J('finger%d-1.%s' % (k, s))
            dir_ = (J('finger%d-2.%s' % (k, s)) - base).normalized()
            axis = dir_.cross(n0).normalized() * 1.0
            M = W_ @ about(base, Matrix.Rotation(spread * (3.5 - k) * .5 * side * t, 3, n0))
            for j, g in enumerate((.62, 1.0, .72)):
                b = 'finger%d-%d.%s' % (k, j + 1, s)
                M = M @ about(J(b), Matrix.Rotation(-(c[k - 2] * g) * t, 3, axis))
                G[ix[b]] = M
        op, fl = thumb[i]
        M = W_ @ about(J('finger1-1.' + s), Matrix.Rotation(op * side * t, 3, m0))
        dir_ = (J('finger1-3.' + s) - J('finger1-1.' + s)).normalized()
        axis = dir_.cross(n0).normalized()
        for j, g in enumerate((.35, .8, .9)):
            b = 'finger1-%d.%s' % (j + 1, s)
            M = M @ about(J(b), Matrix.Rotation(-fl * g * t, 3, axis))
            G[ix[b]] = M
        where['hand%d' % i] = (W_, basis(m0, n0), w0)
        where['arm%d' % i] = (sh, e, w)
        # The leg.
        h0, k0, f0_ = J('upperleg01.' + s), J('lowerleg01.' + s), J('foot.' + s)
        hh = root @ h0
        yaw = (toes[i] if toes else 0) * t
        if feet:
            A = f0_.lerp(V3(feet[i]) + V3((0, 0, f0_.z)), t)
        else:
            A = f0_.copy()
        kn, A = bend(hh, A, (k0 - h0).length, (f0_ - k0).length, V3((0, 1, 0)).lerp(V3(knees[i]).normalized(), t))
        z0 = V3((0, 1, 0))
        up_ = lambda a, b, p: basis(b - a, p)
        fwd = V3(knees[i]) if t > .02 else z0
        fwd = z0.lerp(fwd.normalized(), t)
        R1 = up_(hh, kn, fwd) @ up_(h0, k0, z0).transposed()
        mid = root.to_3x3().to_quaternion().slerp(R1.to_quaternion(), .55).to_matrix()
        G[ix['upperleg01.' + s]] = about(h0, R1, hh)
        G[ix['upperleg02.' + s]] = about(h0, R1, hh)
        foot = Matrix.Rotation(yaw, 3, 'Z')
        R2 = up_(kn, A, fwd) @ up_(k0, f0_, z0).transposed()
        G[ix['lowerleg01.' + s]] = about(k0, R2, kn)
        G[ix['lowerleg02.' + s]] = about(k0, R2, kn)
        G[ix['foot.' + s]] = about(f0_, foot, A)
        where['leg%d' % i] = (hh, kn, A)
    for i in range(len(par)):         # the small bones of the face and the toes go with their parents
        chain = []
        j = i
        while G[j] is None:
            chain.append(j)
            j = par[j]
        for q in chain:
            G[q] = G[j]
    return G, where


def skinned(G, ids=None):
    """All points carried by the bones."""
    d = data()
    V = d['v']
    A = np.array([np.array(g) for g in G])
    P = np.concatenate((V, np.ones((len(V), 1))), 1)
    out = np.zeros((len(V), 3))
    q = np.einsum('nij,nj->ni', A[d['wj']][:, :3, :], P[d['wi']])
    np.add.at(out, d['wi'], q * d['wk'][:, None])
    return out


def share(prefixes):
    """For each point how much of it belongs to the bones that begin so."""
    d = data()
    ok = np.array([any(str(n).startswith(p) for p in prefixes) for n in d['names']])
    w = np.zeros(len(d['v']))
    np.add.at(w, d['wi'], d['wk'] * ok[d['wj']])
    return w


def piece(V, faces, level=1, thick=0.0, name='piece'):
    """Points and faces to a smooth mesh: points no face uses are dropped, `level` times divided, given a thickness."""
    faces = np.asarray(faces)
    use, inv = np.unique(faces, return_inverse=True)
    F = inv.reshape(faces.shape)
    me = bpy.data.meshes.new(name)
    me.from_pydata(V[use].tolist(), [], [tuple(f) if f[3] != f[2] else tuple(f[:3]) for f in F.tolist()])
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    if thick:
        q = o.modifiers.new('t', 'SOLIDIFY')
        q.thickness, q.offset = thick, 1
    if level:
        q = o.modifiers.new('s', 'SUBSURF')
        q.levels = q.render_levels = level
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    m = e.to_mesh()
    v, n = np.empty(len(m.vertices) * 3), np.empty(len(m.vertices) * 3)
    m.vertices.foreach_get('co', v)
    m.vertices.foreach_get('normal', n)
    f = [tuple(p.vertices) for p in m.polygons]
    e.to_mesh_clear()
    bpy.data.objects.remove(o)
    return v.reshape(-1, 3), n.reshape(-1, 3), f


def pick(group, w, least=.5):
    """The faces of a group all of whose points have w over `least`."""
    f = data()['f_' + group]
    return f[(w[f] > least).all(1)]


# ---- cloth

def drape(P, keys, seconds=1.1, fps=24, settle=14, inflate=.014, level=1, stiff=12.0, fold=.6, gravity=1.62, extra=(), name='cloth', faces=None, pin=None, shrink=0.0):
    """The clothes P (a mask of points of the tights) from the stand to the pose. keys: t -> matrices of the bones. Returns points and faces in the pose."""
    d = data()
    sc = bpy.context.scene
    steps = 16
    move_ = int(seconds * fps)
    body_faces = d['f_body']
    use, inv = np.unique(body_faces, return_inverse=True)
    BF = inv.reshape(body_faces.shape)
    frames = [skinned(keys(i / steps)) for i in range(steps + 1)]
    me = bpy.data.meshes.new('b')
    me.from_pydata(frames[0][use].tolist(), [], BF.tolist())
    b = bpy.data.objects.new('b', me)
    bpy.context.collection.objects.link(b)
    b.shape_key_add(name='Basis')
    for i in range(1, steps + 1):
        k = b.shape_key_add(name='k%d' % i)
        k.data.foreach_set('co', frames[i][use].ravel())
        a, c, e = (1 + move_ * (i + q) / steps for q in (-1, 0, 1))
        k.value = 0
        k.keyframe_insert('value', frame=a)
        k.value = 1
        k.keyframe_insert('value', frame=c)
        if i < steps:
            k.value = 0
            k.keyframe_insert('value', frame=e)
    act = me.shape_keys.animation_data.action
    try:
        curves = act.fcurves
    except AttributeError:
        curves = act.layers[0].strips[0].channelbags[0].fcurves
    for fc in curves:
        for q in fc.keyframe_points:
            q.interpolation = 'LINEAR'
    q = b.modifiers.new('c', 'COLLISION')
    b.collision.thickness_outer, b.collision.cloth_friction = .006, 8
    others = []
    for V_, F_ in extra:
        m2 = bpy.data.meshes.new('x')
        m2.from_pydata(V_, [], F_)
        o2 = bpy.data.objects.new('x', m2)
        bpy.context.collection.objects.link(o2)
        o2.modifiers.new('c', 'COLLISION')
        o2.collision.thickness_outer, o2.collision.cloth_friction = .006, 14
        others.append(o2)
    v, n, f = piece(d['v'], faces, level)
    c = bpy.data.meshes.new(name)
    c.from_pydata((v + n * inflate).tolist(), [], f)
    o = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(o)
    if pin is not None:
        g = o.vertex_groups.new(name='pin')
        for i, k in enumerate(pin(v)):
            if k > 0:
                g.add([i], float(k), 'REPLACE')
        # what is pinned goes with the body: a surface deform would be exact, the nearest point is enough
        s = o.modifiers.new('sd', 'SURFACE_DEFORM')
        s.target = b
        s.vertex_group = 'pin'
        bpy.context.view_layer.objects.active = o
        sc.frame_set(1)
        with bpy.context.temp_override(object=o, active_object=o):
            bpy.ops.object.surfacedeform_bind(modifier='sd')
    q = o.modifiers.new('cloth', 'CLOTH')
    s = q.settings
    s.quality, s.mass, s.air_damping = 5, .22, 1.0
    s.tension_stiffness = s.compression_stiffness = stiff
    s.shear_stiffness, s.bending_stiffness = stiff * .4, fold
    s.tension_damping = s.compression_damping = s.shear_damping = 6
    s.bending_damping = .6
    s.shrink_min = shrink
    if pin is not None:
        s.vertex_group_mass = 'pin'
    q.collision_settings.collision_quality = 2
    q.collision_settings.distance_min = .004
    q.collision_settings.use_self_collision = True
    q.collision_settings.self_distance_min = .004
    end = 1 + move_ + settle
    q.point_cache.frame_start, q.point_cache.frame_end = 1, end
    sc.gravity = (0, 0, -gravity)
    sc.render.fps = fps
    sc.frame_start, sc.frame_end = 1, end
    import time
    t0 = time.time()
    for i in range(1, end + 1):
        sc.frame_set(i)
        if i % 8 == 0:
            print('CLOTH', name, i, 'of', end, round(time.time() - t0), 's', flush=True)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    m = e.to_mesh()
    v = np.empty(len(m.vertices) * 3)
    m.vertices.foreach_get('co', v)
    f = [tuple(p.vertices) for p in m.polygons]
    e.to_mesh_clear()
    for w in [o, b] + others:
        bpy.data.objects.remove(w)
    sc.frame_set(1)
    sc.gravity = (0, 0, -9.81)
    return v.reshape(-1, 3), f


def fall(V, faces, things, frames=70, stiff=9.0, fold=.9):
    """A sheet let fall on things that stand still."""
    sc = bpy.context.scene
    keep = []
    for V_, F_ in things:
        m = bpy.data.meshes.new('x')
        m.from_pydata(V_, [], F_)
        o = bpy.data.objects.new('x', m)
        bpy.context.collection.objects.link(o)
        o.modifiers.new('c', 'COLLISION')
        o.collision.thickness_outer, o.collision.cloth_friction = .006, 20
        keep.append(o)
    m = bpy.data.meshes.new('sheet')
    m.from_pydata(V, [], faces)
    o = bpy.data.objects.new('sheet', m)
    bpy.context.collection.objects.link(o)
    q = o.modifiers.new('cloth', 'CLOTH')
    s = q.settings
    s.quality, s.mass, s.air_damping = 6, .5, 1.2
    s.tension_stiffness = s.compression_stiffness = stiff
    s.shear_stiffness, s.bending_stiffness = stiff * .4, fold
    s.tension_damping = s.compression_damping = s.shear_damping = 5
    q.collision_settings.distance_min = .005
    q.collision_settings.use_self_collision = True
    q.collision_settings.self_distance_min = .006
    q.point_cache.frame_start, q.point_cache.frame_end = 1, frames
    sc.gravity, sc.render.fps, sc.frame_start, sc.frame_end = (0, 0, -4.0), 24, 1, frames
    for i in range(1, frames + 1):
        sc.frame_set(i)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = e.to_mesh()
    v = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', v)
    f = [tuple(p.vertices) for p in me.polygons]
    e.to_mesh_clear()
    for w in [o] + keep:
        bpy.data.objects.remove(w)
    sc.frame_set(1)
    return v.reshape(-1, 3), f


def loose_glove(F, m='rubber', plate='slate', cuff='ochre', left=False):
    """A glove that lies on the table: a hand that nobody holds. F: palm down, the fingers along y."""
    if not FILE[0]:
        return K.box(m, (.09, .20, .04), F @ move(0, .09, 0), .02)
    i = 1 if left else 0
    G, at = pose(hips=(J('upperleg01.L') + J('upperleg01.R')) / 2, curl=((.30, .22, .26, .38),) * 2, thumb=((-.2, .30),) * 2, spread=.10)
    W_, R0, w0 = at['hand%d' % i]
    H = F @ (Matrix.Translation(w0) @ R0.to_4x4()).inverted() @ W_.inverted()
    glove(H, G, i, m, plate)
    tube(cuff, (0, -.052, 0), (0, -.008, 0), .040, F, 40)
    for k in range(3):
        tube(m, (0, -.012 + k * .010, 0), (0, -.005 + k * .010, 0), .037 - k * .001, F, 32)
    loft('slate', [[(r * math.cos(i * math.tau / 40), y, r * math.sin(i * math.tau / 40)) for i in range(40)] for r, y in ((.034, -.052), (.042, -.054), (.044, -.060), (.042, -.066), (.034, -.066), (.031, -.02))], F, smooth=True)


def empty_boot(F):
    """A boot of the road that nobody wears: the shaft open, a cap on the toes, two clamps, a sole with teeth. y: the toes."""
    import people
    n = 56
    shaft = []
    for z, r, y, sag in ((.075, .056, -.030, 0), (.11, .055, -.032, .002), (.17, .058, -.038, .004), (.235, .064, -.044, .003), (.275, .068, -.048, 0), (.283, .070, -.048, 0), (.287, .067, -.048, 0), (.280, .062, -.048, 0), (.20, .054, -.040, 0), (.10, .047, -.034, 0)):
        shaft.append([((r + sag * noise.noise(V3((math.cos(k * math.tau / n) * 3, math.sin(k * math.tau / n) * 3, z * 30)))) * math.cos(k * math.tau / n), y + r * 1.06 * math.sin(k * math.tau / n), z) for k in range(n)])
    loft('padding2', shaft, F, smooth=True)
    v, _, f = people.melt([people.limb([((0, -.055, .070), .052), ((0, .02, .072), .054), ((0, .105, .058), .050), ((0, .170, .048), .040)], 40), people.limb([((0, -.030, .13), .056), ((0, -.034, .09), .056)], 40)], .0050, 9)
    put('padding2', v, f, F, True)
    O = [(.046, -.115), (.056, -.04), (.050, .03), (.062, .12), (.050, .200), (.026, .228), (-.026, .228), (-.048, .200), (-.058, .12), (-.048, .03), (-.054, -.04), (-.044, -.115)]
    K.prism('rubber', O, .010, .030, F, r=.005)
    for k in range(9):
        w = .040 if k in (0, 8) else .050
        K.box('rubber', (w * 2, .022, .014), F @ move(0, -.095 + k * .038, .007), .004)
    v, f = people.ball((0, .150, .040), (.056, .074, .046), n=40, m=22)
    v = [(x, y, max(z, .028)) for x, y, z in v]
    put('ochre', v, f, F, True)
    for z, q in ((.125, .060), (.205, .064)):
        L = [((q + .002) * math.cos(t), -.036 - (z - .12) * .10 + (q + .003) * 1.06 * math.sin(t), z) for t in (k * math.tau / 40 for k in range(41))]
        hose('strap', L, .0055, F, 12, 2)
        K.box('steel', (.020, .008, .024), F @ move(q + .006, -.036, z), .002)


def finish(V, F, level=1, thick=.0022):
    """A cloth that has fallen: divided once more, given two sides and a hem."""
    f = np.array([q if len(q) == 4 else (*q, q[-1]) for q in F])
    return piece(np.asarray(V), f, level, thick)


# ---- the head: eyes, hair, a cap that is knitted round it

def hairs(m, roots, dirs, long_, thick=.00028, sag=.25, F=None, seed=1, steps=3):
    """Short hairs as thin three-sided needles that bend down."""
    r = random.Random(seed)
    V, f = [], []
    for p, d in zip(roots, dirs):
        d = V3(d).normalized()
        L = long_ * r.uniform(.65, 1.2)
        u = d.orthogonal().normalized()
        w = d.cross(u)
        a = len(V)
        for i in range(steps):
            t = i / steps
            c = V3(p) + d * L * t + V3((0, 0, -1)) * L * sag * t * t
            for j in range(3):
                q = j * math.tau / 3
                V.append(c + (u * math.cos(q) + w * math.sin(q)) * thick * (1 - .7 * t))
        V.append(V3(p) + d * L + V3((0, 0, -1)) * L * sag)
        for i in range(steps - 1):
            f += [(a + i * 3 + j, a + i * 3 + (j + 1) % 3, a + i * 3 + 3 + (j + 1) % 3, a + i * 3 + 3 + j) for j in range(3)]
        e = a + (steps - 1) * 3
        f += [(e + j, e + (j + 1) % 3, len(V) - 1) for j in range(3)]
    put(m, [tuple(v) for v in V], f, F, True)


def sample(V, N, faces, keep, n, seed=2):
    """n random points on those faces whose middle `keep` likes: the point and the way out."""
    r = random.Random(seed)
    A, tri = [], []
    for f in faces:
        c = V[list(f)].mean(0)
        if keep(c):
            for t in ((f[0], f[1], f[2]),) + (((f[0], f[2], f[3]),) if len(f) == 4 else ()):
                a, b, c_ = V[t[0]], V[t[1]], V[t[2]]
                A.append(np.linalg.norm(np.cross(b - a, c_ - a)))
                tri.append(t)
    P, D = [], []
    for t in r.choices(tri, A, k=n):
        a, b = r.random(), r.random()
        if a + b > 1:
            a, b = 1 - a, 1 - b
        P.append(V[t[0]] * (1 - a - b) + V[t[1]] * a + V[t[2]] * b)
        D.append(N[t[0]] * (1 - a - b) + N[t[1]] * a + N[t[2]] * b)
    return P, D


def head(F, G, cap='knit', beard=True, gaze=(0.0, 0.0)):
    """Built in the straight stand, where the face looks along y, then carried by the bone of the head."""
    d = data()
    H = F @ G[d['ix']['head']]
    V = d['v']
    w = share(('head', 'neck', 'jaw', 'special', 'eye', 'oris', 'orbicularis', 'levator', 'risorius', 'temporalis', 'oculi', 'tongue'))
    fs = pick('body', w, .02)
    posed = skinned(G)
    v, n, f = piece(posed, fs, 2)
    put('face', v, f, F, True)
    v, n, f = piece(V, fs, 2)
    skull = BVHTree.FromPolygons(v.tolist(), f)
    eyes = []
    for s in ('l', 'r'):
        q = V[np.unique(d['f_helper-%s-eye' % s])]
        c, r = V3((q.max(0) + q.min(0)) / 2), float(np.ptp(q[:, 0])) / 2
        eyes.append((c, r))
        E = H @ Matrix.Translation(c) @ Matrix.Rotation(gaze[0], 4, 'Z') @ Matrix.Rotation(gaze[1], 4, 'X') @ Matrix.Rotation(-math.pi / 2, 4, 'X')
        k = 36
        ring = lambda a, z=0, q=1.0: [(r * q * math.sin(a) * math.cos(i * math.tau / k), r * q * math.sin(a) * math.sin(i * math.tau / k), r * q * math.cos(a) + z) for i in range(k)]
        loft('eyeball', [ring(math.pi - .02 - j * (math.pi - .02 - .44) / 16) for j in range(17)], E, smooth=True)
        loft('iris', [ring(.44), ring(.40, -.0004), ring(.20, -.0010)], E, smooth=True)
        loft('black', [ring(.20, -.0010), ring(.001, -.0010)], E, smooth=True)
        loft('cornea', [ring(.50, .00005), ring(.38, r * .030), ring(.22, r * .052), ring(.001, r * .060)], E, smooth=True)
    for f_ in ('f_helper-upper-teeth', 'f_helper-lower-teeth'):
        a, b, c_ = piece(posed, d[f_], 1)
        put('eyeball', a, c_, F, True)
    r_ = random.Random(5)
    out = V3((0, 1, 0))
    for i, (c, r) in enumerate(eyes):       # brows and lashes
        s = 1 if c.x > 0 else -1
        P, D = [], []
        for _ in range(420):
            t = r_.random()
            x = c.x + s * (-.016 + .046 * t)
            z = c.z + .0185 + .0065 * math.sin(math.pi * min(1, t * 1.15) * .72) + r_.uniform(-.0030, .0030) * (1 - .55 * t)
            h = skull.ray_cast(V3((x, c.y + .2, z)), V3((0, -1, 0)))
            if h[0] is None:
                continue
            P.append(h[0])
            D.append(V3((s * (.75 + .35 * t), .42, .55 - .95 * t)))
        hairs('hair', P, D, .0085, .00022, .05, H, 7 + i)
        P, D = [], []
        for _ in range(90):
            a = r_.uniform(-1.05, 1.05)
            P.append(c + V3((math.sin(a) * r * 1.10, math.cos(a) * r * 1.02 + .0012, .0042 + .0024 * math.cos(a))))
            D.append(V3((math.sin(a) * .9, 1.0, .55)))
        hairs('hair', P, D, .0075, .00013, -.35, H, 17 + i)
    m0 = V3((d['head'][d['ix']['oris05']] + d['head'][d['ix']['oris01']]) / 2)
    mouth = V3((0, m0.y, m0.z))
    ear = eyes[0][0].z
    if beard:
        def keep(c):
            x, y, z = abs(c[0]), c[1], c[2] - mouth.z
            if z > .050 or z < -.085 or y < mouth.y - .100:
                return False
            if x < .025 and abs(z) < .0072:
                return False
            line = -.004 + max(0, x - .030) * 1.35           # the edge of the beard climbs to the ear
            if x < .031 and .0072 <= z < .0185:
                return True
            return z < line and not (z < -.052 and y < mouth.y - .062)
        P, D = sample(v, n, f, keep, 7600)
        D = [V3(q) * .55 + V3((0, .10, -.75)) for q in D]
        hairs('hair', P, D, .0095, .00020, .15, H, 3)

    def nape(c):
        return c[1] < eyes[0][0].y - .055 and mouth.z - .012 < c[2] < ear + .02 and not (abs(c[0]) > .066 and c[1] > eyes[0][0].y - .105 and c[2] < ear - .004)
    P, D = sample(v, n, f, nape, 5200, 4)
    D = [V3(q) * .5 + V3((0, -.12, -.85)) for q in D]
    hairs('hair', P, D, .0100, .00022, .1, H, 5)
    if cap:
        knit(H, skull, V3((0, eyes[0][0].y - .098, ear + .012)), cap)


def knit(H, skull, c, m):
    """A cap knitted in ribs, its edge turned up. It follows the skull: rays from the middle of the head find it."""
    N, turns = 72 * 6, 72
    tilt = lambda a: .010 * math.cos(a)              # higher over the brow
    memo = {}

    def far(a, e):
        k = (round(a, 4), round(e, 4))
        if k not in memo:
            d = V3((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
            h = skull.ray_cast(c, d)
            memo[k] = (h[0] - c).length if h[0] else .1
        return memo[k]

    def ring(e, lift, rib, wide=1.0):
        out = []
        for i in range(N):
            a = i * math.tau / N
            j = round(a * 48 / math.tau)
            base = far(j * math.tau / 48, e) * .5 + .25 * (far((j + 1) * math.tau / 48, e) + far((j - 1) * math.tau / 48, e))
            b = lift + rib * (abs(math.cos(a * turns / 2)) ** .7 - .5)
            d = V3((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
            out.append((c + d * (base + b), a))
        return out

    def smooth(r):
        P = np.array([tuple(p) for p, _ in r])
        base = np.array([np.linalg.norm(p - np.array(c)) for p in P])
        k = np.ones(41) / 41
        low = np.convolve(np.concatenate((base[-20:], base, base[:20])), k, 'valid')
        return low
    rows = []
    for j in range(62):              # the crown, over it a peak where the ribs are drawn together
        t = j / 61
        e = -.06 + t * (math.pi / 2 + .05)
        r = ring(e, 0, 0)
        low = smooth(r)
        rib = .0024 * min(1, (1 - t) * 3.2 + .05) if t > .1 else .0024
        g = []
        for i in range(N):
            a = i * math.tau / N
            row = .0004 * math.sin(j * 2.6 + (i % 6) * .6)
            q = low[i] + .0075 + .010 * math.sin(math.pi * min(1, t * 1.05)) ** 2 + rib * (abs(math.cos(a * turns / 2)) ** .7 - .5) + row
            d_ = V3((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
            p = c + d_ * q
            p.z += tilt(a) * (1 - t)
            p.y -= .006 * t * t
            g.append(tuple(p))
        rows.append(g)
    loft(m, rows[::-1], H, smooth=True)
    band = []
    for j in range(23):              # the turned-up edge: thick, round at both rims
        s = j / 22 * math.tau
        up, out = math.cos(s), math.sin(s)
        e = .055 + .165 * (math.copysign(abs(up) ** .45, up))
        r = ring(e, 0, 0)
        low = smooth(r)
        g = []
        for i in range(N):
            a = i * math.tau / N
            q = low[i] + .0105 + .0062 * math.copysign(abs(out) ** .8, out) + (.0026 * (abs(math.cos(a * turns / 2)) ** .7 - .5) if out > -.3 else 0)
            d_ = V3((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
            p = c + d_ * q
            p.z += tilt(a) - .004
            g.append(tuple(p))
        band.append(g)
    band.append(band[0])
    loft(m, band, H, smooth=True)


# ---- the man in his overalls

def memory(name, make):
    """A simulation is long, its result is kept beside the body."""
    p = os.path.join(os.path.dirname(FILE[0]), 'cloth-%s.npz' % name)
    if os.path.exists(p):
        z = np.load(p)
        return z['v'], [tuple(q) for q in z['f'].tolist()]
    v, f = make()
    np.savez_compressed(p, v=v, f=np.array([q if len(q) == 4 else (*q, q[-1]) for q in f]))
    return v, f


def man(F, name, P, cap='knit', beard=True, vest='vest', overall='overall', own=False, extra=(), gaze=(0, 0), sleeves=True):
    """P: the words of the pose. extra: things the cloth must not go through, in the person's own metres."""
    d = data()
    G, at = pose(t=1.0, **P)
    V = skinned(G)
    arm = share(('upperarm', 'lowerarm', 'wrist', 'metacarpal', 'finger'))
    # Skin: the hands and the forearms below the rolled sleeves.
    fore = share(('lowerarm', 'wrist', 'metacarpal', 'finger')) if sleeves else share(('wrist', 'metacarpal', 'finger'))
    v, n, f = piece(V, pick('body', fore, .55), 2)
    put('face', v, f, F, True)
    low = (share(('lowerarm02', 'wrist')) if sleeves else share(('wrist',))) + share(('foot', 'toe')) * 1.6
    tights = d['f_helper-tights']
    fs = tights[(low[tights] < .42).all(1)]
    cv, cf = memory(name, lambda: drape(None, lambda t: pose(t=t, **P)[0], faces=fs, extra=extra, inflate=.013, level=1, stiff=14, fold=.25))
    if own:
        c = [((at['arm%d' % i][1])) for i in (0, 1)]
        ch = at['chest'] @ J('spine01')
        cf = [q for q in cf if min((V3(cv[q[0]]) - e).length for e in c) < .30 and V3(cv[q[0]]).y > ch.y + .02]
    v, n, f = finish(cv, cf, 1)
    put(overall, v, f, F, True)
    for i in (0, 1):               # the sleeve, rolled three times
        sh, e, w = at['arm%d' % i]
        u = (w - e).normalized()
        if not sleeves:
            break
        a = u.orthogonal().normalized()
        b = u.cross(a)
        tree = BVHTree.FromPolygons(cv.tolist(), cf)
        skin_ = BVHTree.FromPolygons(V.tolist(), d['f_body'].tolist())
        for k in range(3):
            c = e + u * ((w - e).length * .47 + (k - 1) * .0125)
            L = []
            for j in range(41):
                q = j * math.tau / 40
                dd = a * math.cos(q) + b * math.sin(q)
                h = skin_.ray_cast(c, dd)
                r = (h[3] if h[0] else .045) + .0085 + (.0030 if k == 1 else 0) + .0018 * noise.noise(dd * 2.1 + V3((k * 3.0 + i * 9, 0, 0)))
                L.append(c + dd * r + u * .0022 * noise.noise(dd * 1.7 + V3((k, 5, i))))
            L[-1] = L[0]
            hose(overall, L, .0088, F, 14, 2)
    if own:
        return at
    head(F, G, cap, beard, gaze)
    if vest:
        padded(F, G, at, vest)
    boots(F, at, P)
    return at


def padded(F, G, at, m):
    """A vest of quilted channels: it stands off the body, it is drawn in where the threads run, small creases gather at them."""
    d = data()
    trunk = share(('spine', 'clavicle', 'shoulder', 'neck', 'root', 'pelvis', 'breast'))
    f_ = d['f_helper-tights']
    z = d['v'][:, 2]
    hipz = J('upperleg01.L').z
    fs = f_[((trunk[f_] > .52) & (z[f_] > hipz + .035)).all(1)]
    posed = skinned(G)
    v, n, f = piece(posed, fs, 3)
    r, _, _ = piece(d['v'], fs, 3)
    # How far a point is from the hem: the edge is thin and round.
    edge = {}
    for q in f:
        for a, b in zip(q, q[1:] + q[:1]):
            k = (min(a, b), max(a, b))
            edge[k] = edge.get(k, 0) + 1
    rimv = np.array(sorted({i for k, c in edge.items() if c == 1 for i in k}))
    dist = np.full(len(r), 9.0)
    for i in range(0, len(r), 4000):
        dist[i:i + 4000] = np.sqrt(((r[i:i + 4000, None, :] - r[rimv][None, :, :]) ** 2).sum(2)).min(1)
    pitch = .068
    phase = (r[:, 2] - hipz) / pitch
    k = np.abs(np.sin(phase * math.pi))
    ang = np.arctan2(r[:, 0], r[:, 1])
    wr = np.array([noise.noise(V3((a * 13, p * 1.1, 2))) + .6 * noise.noise(V3((a * 29, p * 1.7, 7))) for a, p in zip(ang, phase)])
    front = np.exp(-(r[:, 0] / .010) ** 2) * (r[:, 1] > .02)
    full = .012 + .024 * k ** .55 + .0052 * wr * (1 - k * .75)
    full = full * (1 - .75 * front)
    e = np.minimum(1, dist / .030)
    off = full * np.sqrt(np.maximum(0, 1 - (1 - e) ** 2)) + .004
    put(m, v + n * off[:, None], f, F, True)
    # The zip, the stand-up collar.
    c = at['chest']
    body_ = BVHTree.FromPolygons((v + n * off[:, None]).tolist(), f)
    L = []
    for i in range(15):
        p0 = V3((0, .5, hipz + .06 + i * .031))
        q0 = V3((0, 0, p0.z))
        j = min(4, int((p0.z - hipz) / .11))
        M = G[d['ix'][('spine05', 'spine04', 'spine03', 'spine02', 'spine01')[j]]]
        a, b = M @ p0, M @ q0
        h = body_.ray_cast(a, (b - a).normalized())
        if h[0]:
            L.append(h[0] + (a - b).normalized() * .002)
    if len(L) > 3:
        hose('slate', L, .0042, F, 10, 6)
        tube('steel', L[-1], L[-1] + V3((0, .004, -.022)), .003, F, 10)
    N = J('neck01')
    rows = []
    for j in range(25):
        t = j / 24 * math.tau
        up, out = math.cos(t), math.sin(t)
        g = []
        for i in range(97):
            a = .16 + (math.tau - .32) * i / 96          # open ahead
            s = V3((math.sin(a), math.cos(a) * 1.10, 0))
            hgt = .034 + .012 * -math.cos(a)
            q = .0085 * (.65 + .35 * abs(math.sin(a * 9)))
            p = N + s * (.076 + q * out * 1.5 + .010 * (1 - up) / 2) + V3((0, -.012, -.012 + hgt * (up * .5 + .5) * 1.5 - .008 * math.cos(a)))
            g.append(tuple(c @ p))
        rows.append(g)
    rows.append(rows[0])
    loft(m, rows, F, closed=False, smooth=True)


def boots(F, at, P):
    """Soft boots for the room: a thick sole, a seam, the top turned down."""
    import people
    toes = P.get('toes', (0, 0))
    for i in (0, 1):
        hh, kn, an = at['leg%d' % i]
        B = move(*P['feet'][i]) @ spin(toes[i])
        q_ = lambda x, y, z: B @ V3((x, y, z))
        v, n, f = people.melt([people.limb([(kn.lerp(an, .70), .068), (kn.lerp(an, .88), .060), (q_(0, -.015, .11), .056), (q_(0, -.022, .06), .052)], 32), people.limb([(q_(0, -.045, .052), .046), (q_(0, .04, .058), .049), (q_(0, .115, .050), .047), (q_(0, .175, .042), .037)], 32)], .0055, 9)
        put('padding2', v, f, F, True)
        K.prism('rubber', [(.046, -.105), (.052, .02), (.055, .12), (.034, .214), (-.028, .214), (-.052, .12), (-.048, .02), (-.044, -.105)], 0, .024, F @ B)
        u = (an - kn).normalized()
        a = u.orthogonal().normalized()
        b = u.cross(a)
        c = kn.lerp(an, .70)
        for k in range(2):
            hose('padding2', [c + u * k * .016 + (a * math.cos(j * math.tau / 24) + b * math.sin(j * math.tau / 24)) * (.071 + .002 * k) for j in range(25)], .0095, F, 14, 2)


def glove(F, G, i, m='rubber', plate='slate'):
    """The same hand in a glove: thicker, with hard plates on the back and on the fingers."""
    d = data()
    s = 'RL'[i]
    w = share(('wrist.' + s, 'metacarpal1.' + s, 'metacarpal2.' + s, 'metacarpal3.' + s, 'metacarpal4.' + s) + tuple('finger%d-%d.%s' % (a, b, s) for a in range(1, 6) for b in range(1, 4)))
    V = skinned(G)
    v, n, f = piece(V, pick('body', w, .45), 2)
    put(m, v + n * .0038, f, F, True)
    W_, R0, w0 = G[d['ix']['wrist.' + s]], None, J('wrist.' + s)
    nrm = lambda k: None
    m0 = (J('finger3-1.' + s) - w0).normalized()
    a0 = (J('finger2-1.' + s) - J('finger5-1.' + s)).normalized()
    side = 1 if i == 0 else -1
    n0 = (m0.cross(a0) * side).normalized()
    B = basis(m0, n0).to_4x4()
    c = (w0 + J('finger3-1.' + s)) / 2
    K.shell(F @ W_ @ Matrix.Translation(c + n0 * .021) @ B, K.cut(.070, .066, .016), .010, plate, .004)
    for k in range(2, 6):
        for j, L in ((1, .026), (2, .018)):
            b = 'finger%d-%d.%s' % (k, j, s)
            p, q = J(b), J(b, True)
            u = (q - p).normalized()
            K.shell(F @ G[d['ix'][b]] @ Matrix.Translation((p + q) / 2 + n0 * .0125) @ basis(u, n0).to_4x4(), K.cut(.0165, L, .004), .0045, plate, .0018)
