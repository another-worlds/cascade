"""What stands and flies far away, so that one sees at once what world this is: a hauler of nine hundred metres, a tower that
talks to the ships, the stars. Metres, true size. The planet near the horizon is only a question to Alex: in the game it is 60 000 km
away, less than two degrees wide and 62 degrees up; each is built round its own middle.
"""
import math
import random

import bpy
from mathutils import Matrix, Vector, noise

import parts as K
from parts import cut, loft, move, prism, shell, slab, spin, tube

R = random.Random(41)


def wall(o, n, v=(0, 0, 1)):
    n, v = Vector(n).normalized(), Vector(v)
    v = (v - n * v.dot(n)).normalized()
    u = v.cross(n)
    return Matrix(((u.x, v.x, n.x, o[0]), (u.y, v.y, n.y, o[1]), (u.z, v.z, n.z, o[2]), (0, 0, 0, 1)))


def section(F, x, w, h, c, k=1.0, z=0.0):
    """A cut rectangle across the way of flight (x)."""
    return [tuple(F @ Vector((x, a * k, b * k + z))) for a, b in cut(w, h, c)]


def windows(F, x0, x1, y, z, n, out, size=2.2):
    """Rows of small lights: they are what tells the size."""
    for i in range(n):
        if R.random() < .72:
            x = x0 + (x1 - x0) * (i + R.random() * .3) / n
            slab('port', x - size, x + size, y - .4, y + .4, z - .7, z + .7, F, 0) if out == 'y' else slab('port', x - size, x + size, y - .7, y + .7, z - .4, z + .4, F, 0)


def ship(F):
    """A hauler: a cut head, a bare spine, blocks of freight round it, three engines. It flies to -x."""
    # The head: planes that step back, a dark cleft, a bridge like a brow.
    for y0, sgn in ((0, 1),):
        S = [(-450, 26, 14, 5), (-425, 58, 30, 10), (-350, 96, 58, 18), (-275, 110, 74, 22), (-235, 104, 70, 20)]
        loft('hull', [section(F, x, w, h, c) for x, w, h, c in S], caps=True)
    for s in (-1, 1):
        for i, (x, l, h) in enumerate(((-395, 60, 16), (-325, 66, 26), (-262, 46, 30))):
            G = F @ wall((x, s * (30 + i * 11 + 9), 3), (-.12 * (2 - i), s, 0))
            shell(G, cut(l, h, 6), 5, 'white' if i != 1 else 'rust', 1.6)
        shell(F @ wall((-300, s * 34, 33), (0, s * .5, 1), (1, 0, 0)), cut(40, 120, 12), 6, 'slate', 2)
        windows(F, -400, -245, s * 56.5, -8, 34, 'y', 1.1)
        windows(F, -380, -250, s * 58, 14, 22, 'y', 1.1)
    prism('dark', [(-360, 26), (-250, 34), (-250, 52), (-300, 58), (-345, 44)], -26, 26, F @ spin(math.pi / 2, 'X'))
    windows(F, -346, -262, 26.5, 44, 24, 'y', 1.2)
    windows(F, -346, -262, -26.5, 44, 24, 'y', 1.2)
    slab('slat', -357, -350, -20, 20, 33, 36, F, .5)
    # The spine: a bone in a cage.
    slab('dark', -240, 300, -13, 13, -13, 13, F, 5)
    for i in range(19):
        x = -225 + i * 29
        L = [section(F, x + q, 44, 44, 13, k) for q, k in ((-2, .82), (-2, 1), (2, 1), (2, .82))]
        loft('slate', L)
    for s in (-1, 1):
        for q in (-1, 1):
            tube('steel', (-235, s * 19, q * 19), (300, s * 19, q * 19), 1.8, F, 6)
    # The freight: seven rings of blocks, some places empty; each block is a wall of crates.
    for i in range(7):
        x = -180 + i * 68
        for a in range(4):
            if (i, a) in ((1, 0), (4, 2), (5, 0)):
                continue
            G = F @ move(x, 0, 0) @ spin(a * math.pi / 2, 'X') @ move(0, 0, 54)
            m = R.choice(('ochre', 'grey', 'slate', 'rust', 'army', 'white'))
            slab('dark', -30, 30, -30, 30, -24, 21, G, 3)
            for k in range(4):
                for j in range(3):
                    mm = m if R.random() < .7 else R.choice(('ochre', 'grey', 'slate', 'white'))
                    slab(mm, -29 + k * 14.8, -29 + k * 14.8 + 13.6, -31, 31, -23 + j * 15.6, -23 + j * 15.6 + 14.2, G, 1.2)
            tube('slate', (-18, 0, -40), (-18, 0, -22), 4, G, 6)
            tube('slate', (18, 0, -40), (18, 0, -22), 4, G, 6)
            if R.random() < .7:
                slab('port', -22, 22, -32.2, -31.2, 23.5, 25, G, 0)
    # The stern: a block, three engines in cut hoods, plates that glow.
    loft('hull', [section(F, x, w, h, c) for x, w, h, c in ((292, 74, 60, 18), (312, 120, 84, 26), (372, 128, 92, 28), (398, 96, 72, 22))], caps=True)
    windows(F, 316, 368, 64.6, 4, 12, 'y', 1.1)
    windows(F, 316, 368, -64.6, 4, 12, 'y', 1.1)
    for y, z in ((-62, -6), (62, -6), (0, 50)):
        G = F @ move(0, y, z)
        loft('white', [section(G, x, w, w * .86, w * .28) for x, w in ((322, 34), (340, 58), (410, 62), (438, 50))], caps=True)
        loft('dark', [section(G, x, w, w * .86, w * .28) for x, w in ((436, 47), (452, 54), (452, 46), (440, 40))])
        prism('plasma', cut(41, 35, 11), 0, .8, G @ move(441, 0, 0) @ wall((0, 0, 0), (1, 0, 0)))
        shell(G @ wall((372, 0, 27), (0, 0, 1), (1, 0, 0)), cut(28, 80, 8), 4, 'rust', 1.4)
    for s in (-1, 1):
        prism('bronze2', [(300, 0), (392, 0), (430, 96), (404, 104), (346, 92)], s * 44 - 1.6, s * 44 + 1.6, F @ move(0, 0, 34) @ spin(math.pi / 2, 'X'))
    slab('red', -448, -444, -2, 2, 6, 9, F, 0)
    slab('green', 300, 304, -66, -63, -20, -17, F, 0)


def plume(F):
    """The breath of the engines: a long faint cone, only light."""
    for y, z in ((-62, -6), (62, -6), (0, 50)):
        for k, (l, r0) in enumerate(((60, 14), (130, 9), (240, 4))):
            tube('plume%d' % k, (444, y, z), (444 + l, y, z), r0, F, 16, r0 * .12, caps=False)


def tower(F):
    """Two hundred and sixty metres: three blades round a dark core, plates that turn to the ships, lights for whoever flies low."""
    for i in range(3):
        G = F @ spin(i * math.tau / 3)
        # A blade: broad below, cut away in the middle, so that the sky is seen through.
        prism('hull', [(9, 0), (34, 0), (30, 14), (15, 40), (11, 96), (9, 168), (5, 216), (3.6, 216), (4.6, 160), (5.4, 92), (7, 40), (9, 16)], -2.0, 2.0, G @ spin(math.pi / 2, 'X'))
        for z, w, h in ((52, 5, 22), (84, 4.4, 26), (122, 3.8, 28), (160, 3.2, 26)):
            for s in (-1, 1):
                shell(G @ wall((9.8 - z * .022, s * 2.0, z), (0, s, 0)), cut(w, h, 1.2), .8, 'white' if z != 122 else 'rust', .3)
        for z in (30, 104, 176):
            tube('slate', (0, 0, z), (10 - z * .03, 0, z + 5), 1.0, G, 6)
        slab('dark', 27, 37, -5, 5, -1, 4, G, 1)
        for z in (12, 70, 140, 210):
            slab('red', 30 - z * .11 if z > 20 else 31, 31.2 - z * .11 if z > 20 else 32, -2.6, 2.6, z, z + 1.2, G, 0)
    tube('dark', (0, 0, 0), (0, 0, 232), 3.4, F, 8, 1.6)
    tube('steel', (0, 0, 232), (0, 0, 262), .8, F, 6, .15)
    slab('red', -.9, .9, -.9, .9, 261, 263, F, 0)
    # Rings with plates that listen.
    for z, r, n in ((92, 19, 9), (150, 15, 7), (198, 11, 5)):
        loft('dark', [[tuple(F @ Vector((q * math.cos(i * math.tau / 24), q * math.sin(i * math.tau / 24), z + h))) for i in range(24)] for q, h in ((r - 2, -1.2), (r, -1.2), (r, 1.2), (r - 2, 1.2))])
        for i in range(n):
            a = i * math.tau / n + z
            if R.random() < .2:
                continue
            G = F @ spin(a) @ move(r + 1.5, 0, z + 3)
            shell(G @ wall((0, 0, 0), (1, 0, R.uniform(-.1, .5))), cut(8.5, 10.5, 2.2), 1.0, R.choice(('white', 'white', 'slate')), .35)
        for i in range(16):
            a = i * math.tau / 16
            if R.random() < .7:
                slab('port', r - .1, r + .1, -.8, .8, z - .5, z + .5, F @ spin(a), 0)
    # At the foot: the house of those who keep it.
    for x, y, w, d, h in ((30, -26, 26, 14, 9), (-34, -20, 18, 18, 7), (6, 36, 34, 12, 11)):
        shell(F @ move(x, y, 0), cut(w, d, 3), h, 'grey', .8)
        slab('port', x - w * .3, x + w * .3, y - d / 2 - .1, y - d / 2 + .1, h * .4, h * .4 + 1.2, F, 0)


def country(material, eye):
    """The land to the horizon, for whoever looks over the near hills: rims of old craters, the Moon's own bend."""
    n, m = 420, 120
    V, F = [], []
    for j in range(m + 1):
        d = 130 * (9500 / 130) ** (j / m)
        for i in range(n):
            a = i * math.tau / n
            x, y = d * math.cos(a), 60 + d * math.sin(a)
            p = Vector((x, y, 0))
            far_ = min(1, max(0, (d - 260) / 900))
            z = -3.2 + 3 * noise.noise(p / 90) * min(1, d / 400)
            z += far_ * (26 * max(0, noise.noise(p / 900 + Vector((3, 8, 0)))) ** 1.2 * 2.2 + 9 * noise.noise(p / 260) + 3 * noise.noise(p / 70))
            z += max(0, min(1, (d - 2600) / 2600)) * 150 * max(0, noise.noise(p / 2300 + Vector((1, 4, 2))) + .12)
            V.append((x, y, z - d * d / (2 * 1737000)))
    for j in range(m):
        F += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    me = bpy.data.meshes.new('country')
    me.from_pydata(V, [], F)
    me.polygons.foreach_set('use_smooth', [True] * len(F))
    me.materials.append(material)
    bpy.context.collection.objects.link(bpy.data.objects.new('country', me))


def glows():
    """Surfaces that parts.py does not know: the breath of an engine, which is almost nothing."""
    for k, (c, p, a) in enumerate((((.45, .78, 1.0), 9, .30), ((.30, .62, 1.0), 4, .16), ((.20, .45, 1.0), 2, .08))):
        m = bpy.data.materials.new('plume%d' % k)
        m.use_nodes = True
        n, l = m.node_tree.nodes, m.node_tree.links
        t, e, x = n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeEmission'), n.new('ShaderNodeMixShader')
        e.inputs['Color'].default_value, e.inputs['Strength'].default_value = (*c, 1), p
        x.inputs['Fac'].default_value = a
        l.new(t.outputs['BSDF'], x.inputs[1])
        l.new(e.outputs['Emission'], x.inputs[2])
        l.new(x.outputs['Shader'], n['Material Output'].inputs['Surface'])


def stars(eye, n=2600):
    """Points of light, about a pixel each: few bright ones, many faint."""
    r = random.Random(3)
    for k, (share, size, power) in enumerate(((.70, .00030, .35), (.24, .00038, .9), (.06, .00052, 2.2))):
        V, F = [], []
        for _ in range(int(n * share)):
            z, a = r.uniform(-.02, 1), r.uniform(0, math.tau)
            q = math.sqrt(1 - z * z)
            d = Vector((q * math.cos(a), q * math.sin(a), z))
            u = d.cross(Vector((0, 0, 1))).normalized()
            v = d.cross(u)
            c, s = Vector(eye) + d * 150000, 150000 * size * r.uniform(.8, 1.2)
            i = len(V)
            V += [tuple(c + u * s), tuple(c + v * s), tuple(c - u * s), tuple(c - v * s)]
            F.append((i, i + 1, i + 2, i + 3))
        me = bpy.data.meshes.new('stars')
        me.from_pydata(V, [], F)
        m = bpy.data.materials.new('star%d' % k)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (0, 0, 0, 1)
        b.inputs['Emission Color'].default_value = (.92, .95, 1, 1)
        b.inputs['Emission Strength'].default_value = power
        me.materials.append(m)
        o = bpy.data.objects.new('stars', me)
        o.visible_diffuse = o.visible_glossy = False
        bpy.context.collection.objects.link(o)


def planet(at, r, sun):
    """Clouds, seas, brown land; on its dark side the cities burn. sun: the way to the sun."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=r, location=at)
    o = bpy.context.object
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    m = bpy.data.materials.new('planet')
    m.use_nodes = True
    t = m.node_tree
    n, l, b = t.nodes, t.links, t.nodes['Principled BSDF']
    co = n.new('ShaderNodeTexCoord')

    def cloud(s, d, w=0.0, rough=.58):
        q = n.new('ShaderNodeTexNoise')
        q.inputs['Roughness'].default_value = rough
        q.inputs['Scale'].default_value, q.inputs['Detail'].default_value, q.inputs['Distortion'].default_value = s / r, d, w
        l.new(co.outputs['Object'], q.inputs['Vector'])
        return q.outputs['Fac']

    def ramp(v, a, c, lo=0.0, hi=1.0):
        q = n.new('ShaderNodeMapRange')
        for i, k in zip(('From Min', 'From Max', 'To Min', 'To Max'), (a, c, lo, hi)):
            q.inputs[i].default_value = k
        l.new(v, q.inputs['Value'])
        return q.outputs['Result']

    def mix(f, a, c):
        q = n.new('ShaderNodeMix')
        q.data_type = 'RGBA'
        l.new(f, q.inputs['Factor'])
        for i, k in ((6, a), (7, c)):
            if isinstance(k, tuple):
                q.inputs[i].default_value = (*k, 1)
            else:
                l.new(k, q.inputs[i])
        return q.outputs[2]
    land = mix(ramp(cloud(5.5, 12), .40, .62), (.075, .050, .032), (.115, .095, .070))
    c = mix(ramp(cloud(1.7, 15, .2, .62), .485, .515), (.006, .016, .034), land)
    c = mix(ramp(cloud(2.6, 15, .55, .66), .50, .74, 0, .80), c, (.42, .44, .46))
    c = mix(ramp(cloud(9, 15, .8, .70), .56, .80, 0, .55), c, (.42, .44, .46))
    l.new(c, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .8
    geo, dot = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = tuple(Vector(sun).normalized())
    l.new(geo.outputs['Normal'], dot.inputs[0])
    night = ramp(dot.outputs['Value'], .02, -.12)
    town = n.new('ShaderNodeMath')
    town.operation = 'MULTIPLY'
    l.new(night, town.inputs[0])
    q = n.new('ShaderNodeMath')
    q.operation = 'MULTIPLY'
    l.new(ramp(cloud(6, 10), .56, .70), q.inputs[0])
    l.new(ramp(cloud(90, 4), .60, .72), q.inputs[1])
    l.new(q.outputs['Value'], town.inputs[1])
    b.inputs['Emission Color'].default_value = (1, .66, .32, 1)
    s = n.new('ShaderNodeMath')
    s.operation = 'MULTIPLY'
    s.inputs[1].default_value = 1.1
    l.new(town.outputs['Value'], s.inputs[0])
    l.new(s.outputs['Value'], b.inputs['Emission Strength'])
    # The air: a thin bright edge.
    rim, add = n.new('ShaderNodeLayerWeight'), n.new('ShaderNodeAddShader')
    rim.inputs['Blend'].default_value = .12
    e = n.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (.30, .55, 1, 1)
    day = ramp(dot.outputs['Value'], -.15, .35, 0, .45)
    k = n.new('ShaderNodeMath')
    k.operation = 'MULTIPLY'
    l.new(rim.outputs['Facing'], k.inputs[0])
    l.new(day, k.inputs[1])
    l.new(k.outputs['Value'], e.inputs['Strength'])
    l.new(b.outputs['BSDF'], add.inputs[0])
    l.new(e.outputs['Emission'], add.inputs[1])
    l.new(add.outputs['Shader'], n['Material Output'].inputs['Surface'])
    o.data.materials.append(m)
