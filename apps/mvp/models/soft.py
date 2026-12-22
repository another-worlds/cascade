"""Soft things for the kit (stage 7): nets of points for Kit.sheet.

`drape` lets Blender's cloth fall on boxes and gives back the net as it lies;
the others are shapes with a little noise. All in the page's axes (x right,
y up, z back), the outside seen where u goes right and v goes up.
"""
import math
import random

import numpy as np


def drape(corner, u, v, n, m, blocks, frames=90, seed=1, slack=.06, pins=(), stiff=4.0, thick=.008, fine=2):
    """A cloth of n by m threads from `corner` along u and v, dropped on `blocks` [x0,y0,z0,x1,y1,z1].

    slack: how much more cloth there is than its outline (this makes the folds);
    pins: the threads (row, column) that hold; fine: the net comes back this many times denser, smoothed.
    Returns points (m*fine+1, n*fine+1, 3)."""
    import bpy
    from mathutils import Vector
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    r = random.Random(seed)
    at = lambda p: Vector((p[0], -p[2], p[1]))  # noqa: E731
    for b in blocks:
        me = bpy.data.meshes.new('block')
        X = [(x, y, z) for x in (b[0], b[3]) for y in (b[1], b[4]) for z in (b[2], b[5])]
        me.from_pydata([at(p) for p in X], [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
        me.update()
        ob = bpy.data.objects.new('block', me)
        sc.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent()
        bpy.ops.object.mode_set(mode='OBJECT')
        bev = ob.modifiers.new('bevel', 'BEVEL')
        bev.width, bev.segments = .03, 3
        ob.modifiers.new('hit', 'COLLISION')
        ob.collision.thickness_outer, ob.collision.cloth_friction = .004, 18
        ob.select_set(False)
    V = [at([corner[a] + u[a] * i / n + v[a] * j / m + (r.uniform(-.006, .006) if a == 1 else 0) for a in range(3)]) for j in range(m + 1) for i in range(n + 1)]
    F = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)]
    me = bpy.data.meshes.new('cloth')
    me.from_pydata(V, [], F)
    ob = bpy.data.objects.new('cloth', me)
    sc.collection.objects.link(ob)
    if pins:
        g = ob.vertex_groups.new(name='pin')
        g.add([j * (n + 1) + i for j, i in pins], 1, 'REPLACE')
    c = ob.modifiers.new('cloth', 'CLOTH')
    s = c.settings
    s.quality, s.mass, s.air_damping = 10, .35, 2
    s.tension_stiffness = s.compression_stiffness = 22
    s.shear_stiffness, s.bending_stiffness = 6, stiff
    s.shrink_min = -slack
    if pins:
        s.vertex_group_mass = 'pin'
    c.collision_settings.collision_quality = 4
    c.collision_settings.distance_min = .006
    c.collision_settings.use_self_collision = True
    c.collision_settings.self_distance_min = thick
    sc.frame_end = frames
    c.point_cache.frame_end = frames
    for f in range(1, frames + 1):
        sc.frame_set(f)
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    q = np.array([(p.co.x, p.co.z, -p.co.y) for p in ev.data.vertices]).reshape(m + 1, n + 1, 3)
    for _ in range(2):  # the crease of a single thread is the solver's, not the cloth's
        k = np.pad(q, ((1, 1), (1, 1), (0, 0)), 'reflect', reflect_type='odd')
        q = q * .5 + (k[:-2, 1:-1] + k[2:, 1:-1] + k[1:-1, :-2] + k[1:-1, 2:]) * .125
    for axis in (0, 1):
        q = dense(q, axis, fine)
    print(f'drape {seed}: {n}x{m}, y {q[..., 1].min():.2f}…{q[..., 1].max():.2f}')
    return q


def dense(q, axis, k):
    """A net with k times the threads along an axis, on a smooth curve through the old ones."""
    q = np.moveaxis(q, axis, 0)
    p = np.concatenate([2 * q[:1] - q[1:2], q, 2 * q[-1:] - q[-2:-1]])
    out = []
    for i in range(len(q) - 1):
        a, b, c, d = p[i:i + 4]
        for j in range(k):
            t = j / k
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.moveaxis(np.array(out + [q[-1]]), 0, axis)


def spin(P, c, rx=0.0, ry=0.0, rz=0.0):
    """Turn a net about its own zero and put it at c."""
    from kit import quat, turn
    return turn(quat(rx, ry, rz), P) + np.array(c, float)


def pillow(size, seed=1, n=26, m=18):
    """The upper and the lower half of a pillow lying flat, corners drawn out a little."""
    r = random.Random(seed)
    w, t, d = (s / 2 for s in size)
    waves = [(r.uniform(2, 7), r.uniform(2, 7), r.uniform(0, 6), r.uniform(.02, .06)) for _ in range(5)]
    out = []
    for side in (1, -1):
        P = np.zeros((m + 1, n + 1, 3))
        for j in range(m + 1):
            for i in range(n + 1):
                a, b = math.sin((i / n - .5) * math.pi), math.sin((j / m - .5) * math.pi)
                a, b = a * side, -b
                k = (max(0, 1 - abs(a) ** 2.6) * max(0, 1 - abs(b) ** 2.6)) ** .52
                dent = sum(q * math.sin(f * a + g * b + h) for f, g, h, q in waves)
                P[j, i] = (a * w * (1 - .07 * (1 - b * b)), side * t * k * (1 + dent * 1.6), b * d * (1 - .09 * (1 - a * a)))
        out.append(P)
    return out


def cushion(size, round_=.34, n=30, m=14, seed=0, dent=.0):
    """A stuffed block: a ball pulled out to a box, in one net that closes on itself."""
    r = random.Random(seed)
    p = [r.uniform(0, 6) for _ in range(4)]
    P = np.zeros((m + 1, n + 1, 3))
    pw = lambda v, e: math.copysign(abs(v) ** e, v)  # noqa: E731
    for j in range(m + 1):
        f = math.pi * (j / m - .5)
        for i in range(n + 1):
            t = math.tau * (i % n) / n
            x, y, z = pw(math.sin(t), round_) * pw(math.cos(f), round_), pw(math.sin(f), round_), pw(math.cos(t), round_) * pw(math.cos(f), round_)
            s = 1 + .03 * math.sin(3 * x + p[0]) * math.sin(4 * z + p[1])
            y -= dent * max(0, y) * max(0, 1 - x * x) * max(0, 1 - z * z)
            P[j, i] = (x * size[0] / 2 * s, y * size[1] / 2, z * size[2] / 2 * s)
    return P


def garment(depth, thick, h, seed=1, n=26, m=12):
    """Clothes on a hanger seen from the side: a flat tube with folds that open downward. Its top is at 0."""
    r = random.Random(seed)
    waves = [(r.randint(2, 6), r.uniform(0, 6), r.uniform(.1, .3)) for _ in range(3)]
    P = np.zeros((m + 1, n + 1, 3))
    for j in range(m + 1):
        b = j / m  # from the hem up
        drop = 1 - b
        # Shoulders: the top narrows and falls off to both sides.
        w = min(1, .16 + (1 - b) * 5.2) if b > .8 else 1
        for i in range(n + 1):
            t = math.tau * (i % n) / n
            fold = sum(q * math.sin(k * t * 2 + f) for k, f, q in waves) * (.25 + drop * .8)
            P[j, i] = (math.sin(t) * thick / 2 * (1 + fold), -h * drop - .05 * (1 - w) * 0, math.cos(t) * depth / 2 * w * (1 + .1 * fold))
    return P


def hanging(w, h, seed=1, n=22, m=16, deep=.018):
    """A towel or a curtain: folds that run down and open to the hem. Middle of the top edge at 0, seen from +z."""
    r = random.Random(seed)
    waves = [(r.uniform(4, 13), r.uniform(0, 6), r.uniform(.3, 1)) for _ in range(4)]
    P = np.zeros((m + 1, n + 1, 3))
    for j in range(m + 1):
        for i in range(n + 1):
            a, drop = i / n - .5, 1 - j / m
            P[j, i] = (a * w * (.94 + .06 * drop), -h * drop, deep * sum(q * math.sin(f * a * 2 + g + drop * .6) for f, g, q in waves) * (.35 + drop))
    return P
