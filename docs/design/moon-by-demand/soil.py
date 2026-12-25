"""The dust of a yard where people work: clods, boot prints with their tread, tyre marks, beaten paths, stones in heaps.

Numbers in arrays, so that a yard can have a corner every two or three centimetres. The large shape of the land comes from
the scene (a function of x and y); here only what feet, wheels and stones have done to it.
"""
import math
import random

import bpy
import numpy as np
from mathutils import Vector, noise

R = random.Random(11)
TABLE = np.random.default_rng(7).random((256, 256))


def cloud(X, Y, size, seed=0):
    """Smooth noise from 0 to 1, one hill per `size` metres."""
    x, y = X / size + seed * 17.3, Y / size + seed * 9.1
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    u, v = x - i, y - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    g = lambda a, b: TABLE[a & 255, b & 255]
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v


def sole(x, y):
    """How deep a boot presses at a point of its own frame, 0 to 1, and its tread. y: to the toes, metres."""
    w = np.where(y > .02, .060 - .9 * np.clip(y - .13, 0, 1) ** 1.6, .050)
    d = np.minimum(w - np.abs(x - .004 * np.sign(y)), np.minimum(y + .150, .165 - y))
    return np.clip(d / .012, 0, 1), d


def walk(path, passes=1, jitter=.16, stride=.62):
    """Steps along a way: (x, y, heading, left or right)."""
    out = []
    for _ in range(passes):
        P = [Vector((x + R.gauss(0, jitter), y + R.gauss(0, jitter))) for x, y in path]
        if R.random() < .5:
            P = P[::-1]
        side, rest = 1, R.uniform(0, stride)
        for a, b in zip(P, P[1:]):
            L, d = (b - a).length, (b - a).normalized()
            while rest < L:
                q = a + d * rest + Vector((d.y, -d.x)) * side * .11
                out.append((q.x + R.gauss(0, .02), q.y + R.gauss(0, .03), math.atan2(-d.x, d.y) + R.gauss(0, .10) - side * .12, side))
                side, rest = -side, rest + stride * R.uniform(.88, 1.12)
            rest -= L
    return out


def smooth_way(P, k=10):
    P = [Vector(p) for p in P]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        out += [.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for t in (j / k for j in range(k))]
    return out + [P[-2]]


def yard(x0, x1, y0, y1, st, base, steps, ways, beaten, material):
    """A fine piece of land. base(x, y): height, crust, old ruts. ways: (points, half gauge, tyre width, depth). beaten: paths people use daily."""
    c = .20
    cx, cy = np.arange(x0, x1 + c * 1.01, c), np.arange(y0, y1 + c * 1.01, c)
    B = np.array([[base(x, y) for x in cx] for y in cy])
    nx, ny = int(round((x1 - x0) / st)) + 1, int(round((y1 - y0) / st)) + 1
    X, Y = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(y0, y1, ny))
    u, v = np.clip((X - x0) / c, 0, len(cx) - 1.001), np.clip((Y - y0) / c, 0, len(cy) - 1.001)
    i, j = u.astype(int), v.astype(int)
    u, v = (u - i)[..., None], (v - j)[..., None]
    G = (B[j, i] * (1 - u) + B[j, i + 1] * u) * (1 - v) + (B[j + 1, i] * (1 - u) + B[j + 1, i + 1] * u) * v
    Z, crust, track = G[..., 0].copy(), G[..., 1], G[..., 2].copy()
    # Where people go every day the dust is pressed smooth and dark.
    beat = np.zeros_like(Z)
    for path, wide in beaten:
        P = smooth_way(path, 8)
        for a, b in zip(P, P[1:]):
            d = b - a
            t = np.clip(((X - a.x) * d.x + (Y - a.y) * d.y) / max(1e-9, d.length_squared), 0, 1)
            e = np.hypot(X - a.x - t * d.x, Y - a.y - t * d.y) + .35 * (cloud(X, Y, .9, 4) - .5)
            beat = np.maximum(beat, np.clip(1.25 - e / wide, 0, 1))
    beat = beat * beat * (3 - 2 * beat)
    edge = np.minimum(np.minimum(X - x0, x1 - X), np.minimum(Y - y0, y1 - Y))
    fade = np.clip(edge / .5, 0, 1)
    rough = (1 - .72 * beat) * fade
    lumps = cloud(X, Y, .13, 2)
    Z += rough * (.030 * (cloud(X, Y, .42, 1) - .5) + .030 * np.clip(lumps - .58, 0, 1) * 2 + .016 * (cloud(X, Y, .060, 3) - .5) + .010 * (cloud(X, Y, .030, 5) - .5))
    Z -= .022 * beat * fade
    shade = .55 * beat
    # Tyres.
    for P, half, wide, deep in ways:
        P = smooth_way(P, 14)
        for s in (-1, 1):
            near, lat, along, run = np.full_like(Z, 9.), np.zeros_like(Z), np.zeros_like(Z), 0.0
            for a, b in zip(P, P[1:]):
                d = b - a
                L = d.length
                if L < 1e-6:
                    continue
                d /= L
                a = a + Vector((d.y, -d.x)) * s * half
                box_ = (X > min(a.x, a.x + d.x * L) - 1) & (X < max(a.x, a.x + d.x * L) + 1) & (Y > min(a.y, a.y + d.y * L) - 1) & (Y < max(a.y, a.y + d.y * L) + 1)
                px, py = X[box_] - a.x, Y[box_] - a.y
                t = np.clip(px * d.x + py * d.y, 0, L)
                l = px * d.y - py * d.x
                e = np.hypot(px - t * d.x, py - t * d.y)
                m = e < near[box_]
                n_, l_, r_ = near[box_], lat[box_], along[box_]
                n_[m], l_[m], r_[m] = e[m], l[m], run + t[m]
                near[box_], lat[box_], along[box_] = n_, l_, r_
                run += L
            inside = np.clip((wide / 2 - near) / .025, 0, 1)
            tread = np.sin(math.tau * (along / .115 + np.abs(lat) / .20))
            Z += fade * (-deep * inside + .011 * inside * np.sign(tread) * np.abs(tread) ** .5 + deep * .55 * np.exp(-((near - wide / 2 - .035) / .035) ** 2) * (near > wide / 2))
            shade = np.maximum(shade, .75 * inside)
    # Boots.
    k = int(.24 / st) + 1
    for (x, y, a, side) in steps:
        i, j = int((x - x0) / st), int((y - y0) / st)
        if i < k or j < k or i >= nx - k or j >= ny - k:
            continue
        w = (slice(j - k, j + k + 1), slice(i - k, i + k + 1))
        dx, dy = X[w] - x, Y[w] - y
        lx, ly = (dx * math.cos(a) + dy * math.sin(a)) * side, -dx * math.sin(a) + dy * math.cos(a)
        p, d = sole(lx, ly)
        soft = 1 - .55 * beat[j, i]
        lug = np.sin(math.tau * ly / .032)
        flat = float(Z[w][p > .5].mean()) if (p > .5).any() else float(Z[j, i])
        press = flat - .036 * soft + .0075 * np.sign(lug) * np.abs(lug) ** .6
        Z[w] = Z[w] * (1 - p) + press * p + .018 * soft * np.exp(-((d + .016) / .014) ** 2) * (d < 0) * (.6 + .8 * cloud(X[w], Y[w], .05, 6))
        shade[w] = np.maximum(shade[w], .62 * p)
    V = np.stack((X, Y, Z), -1).reshape(-1, 3)
    n = np.arange(nx * ny).reshape(ny, nx)
    F = np.stack((n[:-1, :-1], n[:-1, 1:], n[1:, 1:], n[1:, :-1]), -1).reshape(-1, 4)
    me = bpy.data.meshes.new('yard')
    me.vertices.add(len(V))
    me.vertices.foreach_set('co', V.ravel())
    me.loops.add(F.size)
    me.loops.foreach_set('vertex_index', F.ravel())
    me.polygons.add(len(F))
    me.polygons.foreach_set('loop_start', np.arange(len(F)) * 4)
    me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
    me.update(calc_edges=True)
    for name, a in (('crust', crust), ('track', np.maximum(track, shade))):
        me.attributes.new(name, 'FLOAT', 'POINT').data.foreach_set('value', a.ravel().astype(np.float32))
    me.materials.append(material)
    bpy.context.collection.objects.link(bpy.data.objects.new('yard', me))

    def height(x, y):
        i, j = int(round((x - x0) / st)), int(round((y - y0) / st))
        return float(Z[j, i]) if 0 <= i < nx and 0 <= j < ny else None
    return height


def stone(seed, fine):
    """One stone: broken faces, not a ball."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=fine, radius=1)
    o = bpy.context.object
    r = random.Random(seed)
    cuts = [(Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(), r.uniform(.55, .92)) for _ in range(9)]
    V = []
    for v in o.data.vertices:
        q = v.co.normalized()
        q *= 1 + .22 * noise.noise(q * 1.4 + Vector((seed * 7.7, 0, 0))) + .06 * noise.noise(q * 5 + Vector((seed, 3, 0)))
        for n, d in cuts:
            k = q.dot(n) - d
            if k > 0:
                q -= n * k * .92
        q += q.normalized() * .025 * noise.noise(q * 9)
        q.z *= .74
        V.append(tuple(q))
    F = np.array([tuple(p.vertices) for p in o.data.polygons])
    bpy.data.objects.remove(o)
    return np.array(V), F


def scatter(places, material, name='stones'):
    """All stones as one mesh. places: (x, y, z, size)."""
    kinds = {2: [stone(k, 2) for k in range(7)], 4: [stone(k + 20, 4) for k in range(5)]}
    V, F, n = [], [], 0
    for x, y, z, s in places:
        v, f = R.choice(kinds[4 if s > .16 else 2])
        a, b = R.uniform(0, math.tau), R.uniform(-.35, .35)
        ca, sa, cb, sb = math.cos(a), math.sin(a), math.cos(b), math.sin(b)
        q = v * np.array([s * R.uniform(.8, 1.35), s, s * R.uniform(.7, 1.1)])
        q = np.stack((q[:, 0], q[:, 1] * cb - q[:, 2] * sb, q[:, 1] * sb + q[:, 2] * cb), -1)
        q = np.stack((q[:, 0] * ca - q[:, 1] * sa + x, q[:, 0] * sa + q[:, 1] * ca + y, q[:, 2] + z), -1)
        V.append(q)
        F.append(f + n)
        n += len(q)
    if not V:
        return
    V, F = np.concatenate(V), np.concatenate(F)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V))
    me.vertices.foreach_set('co', V.ravel())
    me.loops.add(F.size)
    me.loops.foreach_set('vertex_index', F.ravel())
    me.polygons.add(len(F))
    me.polygons.foreach_set('loop_start', np.arange(len(F)) * 3)
    me.update(calc_edges=True)
    me.materials.append(material)
    bpy.context.collection.objects.link(bpy.data.objects.new(name, me))


def strew(n, area, height, keep, heaps=()):
    """Stones by the law of broken rock: many small, few large, thicker round craters and in heaps."""
    out = []
    for _ in range(n):
        if heaps and R.random() < .55:
            hx, hy, hr = R.choice(heaps)
            a, d = R.uniform(0, math.tau), hr * abs(R.gauss(0, .6))
            x, y = hx + d * math.cos(a), hy + d * math.sin(a)
        else:
            x, y = R.uniform(area[0], area[1]), R.uniform(area[2], area[3])
        s = .012 / max(1e-3, R.random()) ** .62
        if s > .95 or not keep(x, y, s):
            continue
        out.append((x, y, height(x, y) + s * R.uniform(-.25, .22), s))
    return out
