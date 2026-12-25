"""What stands and flies far away, so that one sees at once what world this is: a port on the very edge of the land, a hauler of
nine hundred metres on its way to it, the planet behind, the stars. Metres, true size, each built round its own middle. The large planet
is a poster's freedom that Alex allowed: in the game it is 60 000 km away, less than two degrees wide and 62 degrees up.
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


def lights(F, x0, x1, y, z, n, w=9, h=4, share=.7):
    """A row of windows on a face that looks to -y."""
    for i in range(n):
        if R.random() < share:
            x = x0 + (x1 - x0) * (i + .5) / n
            slab('port', x - w / 2, x + w / 2, y - 2, y + 1, z - h / 2, z + h / 2, F, 0)


def gate(F, H, lean, w, dark='slate', side=1):
    """One wall of the gate: a blade that leans over, cut in tiers, a cleft down its middle with light in it."""
    c = lambda t: lean * t ** 1.7          # how far it has leaned at the part t of its height
    P = [(-w * .62, 0), (w * .62, 0)] + [(c(t) + w * k, H * t) for t, k in ((.10, .42), (.42, .34), (.45, .42), (.60, .38), (.63, .27), (.92, .20))] + [(c(1) + w * .10, H), (c(1) - w * .16, H * .985)] + \
        [(c(t) - w * k, H * t) for t, k in ((.80, .24), (.77, .34), (.55, .38), (.52, .28), (.12, .42))]
    prism('dark', P, -70, 70, F @ spin(math.pi / 2, 'X'))
    for t0, t1, a, b in ((.03, .11, -.44, .44), (.13, .27, -.38, -.06), (.13, .27, .04, .36), (.29, .41, -.32, -.05), (.29, .41, .05, .31), (.47, .59, .06, .34), (.56, .61, -.33, -.06), (.64, .76, .05, .22), (.64, .76, -.29, -.05), (.79, .91, -.20, -.02), (.79, .91, .05, .17)):
        q = [(c(t0) + w * a, H * t0), (c(t0) + w * b, H * t0), (c(t1) + w * b * .94, H * t1), (c(t1) + w * a * .94, H * t1)]
        for y, m in ((-70, dark), (70, dark)):
            shell(F @ wall((0, y, 0), (0, 1 if y > 0 else -1, 0)), [(x * (-1 if y > 0 else 1), z) for x, z in (q if y < 0 else q[::-1])], 14, m if R.random() < .8 else 'hull', 4)
        for k in range(R.randint(1, 3)):
            z = H * (t0 + (t1 - t0) * R.uniform(.15, .85))
            x = c(z / H)
            lights(F, x + w * a * .85, x + w * b * .85, -84, z, int(w * (b - a) / 22) + 1)
    L = [(c(t) - 5, H * t) for t in (.12, .3, .5, .7, .9)]
    for (x0, z0), (x1, z1) in zip(L, L[1:]):       # the cleft
        prism('slat', [(x0 - 3, z0), (x0 + 3, z0), (x1 + 3, z1), (x1 - 3, z1)], 72, 76, F @ spin(math.pi / 2, 'X'))
    slab('red', c(1) - 7, c(1) + 7, -8, 8, H + 6, H + 20, F, 0)


def port(F):
    """The port on the edge of the land: a gate of two leaning walls, a deck hung between them where the haulers come in, landing plates on stalks,
    a ramp that throws the freight to the sky. Three kilometres wide, eleven hundred metres high. A proposal, its name is not given."""
    # The foot: terraces, cut at their ends.
    for x, w, d, z, h, m in ((0, 3000, 900, -200, 250, 'dark'), (-180, 2350, 760, 50, 45, 'slate'), (-260, 1650, 600, 95, 60, 'dark'), (640, 620, 420, 95, 90, 'slate')):
        shell(F @ move(x, 0, z), cut(w, d, 130), h, m, 14)
        for k in range(3):
            lights(F, x - w * .44, x + w * .44, -d / 2 - 1, z + h * (.3 + .25 * k), int(w / 34), 11, 4, .55)
    gate(F @ move(-560, 0, 60), 1040, 330, 300)
    gate(F @ move(420, 60, 60) @ spin(math.pi), 690, 250, 240, 'grey')
    # The deck between the walls and what is hung on it; a hauler lies in its cradle and tells the size.
    P = [(-420, 0), (300, 0), (350, 26), (320, 62), (-380, 62), (-440, 34)]
    prism('slate', P, -150, 130, F @ move(0, 0, 560) @ spin(math.pi / 2, 'X'))
    lights(F, -380, 290, -131, 590, 26, 14, 7, .8)
    for i in range(6):
        slab('dark', -350 + i * 116, -290 + i * 116, -120, 110, 500, 560, F, 8)
        slab('slat', -340 + i * 116, -300 + i * 116, -122, -118, 512, 518, F, 0)
    ship(F @ move(-60, -150, 372) @ Matrix.Scale(.62, 4))
    for x in (-250, -20, 170):
        prism('dark', [(-14, 0), (14, 0), (26, -120), (10, -150), (-10, -150), (-26, -120)], 100, 140, F @ move(x, 0, 505) @ spin(math.pi / 2, 'X'))
    # Plates on stalks: whoever is small lands there.
    for x, y, z, r in ((-1130, -120, 330, 150), (-1390, 90, 210, 120), (930, -60, 400, 135)):
        G = F @ move(x, y, z)
        tube('dark', (0, 0, -z), (0, 0, -20), r * .20, G, 8, r * .13)
        prism('slate', [(-r * .45, -60), (r * .45, -60), (r, 0), (r, 16), (-r, 16), (-r, 0)], -r * .7, r * .7, G @ spin(math.pi / 2, 'X'))
        shell(G @ move(0, 0, 16), cut(r * 2, r * 1.6, r * .4), 10, 'hull', 5)
        lights(G, -r * .9, r * .9, -r * .7 - 2, 6, 9, 10, 5, .9)
    # The ramp: a rail on ribs, rising to the right.
    a, b = Vector((520, -260, 60)), Vector((2050, -260, 520))
    d = b - a
    prism('slate', [(a.x, a.z), (b.x, b.z), (b.x + 30, b.z + 34), (a.x, a.z + 46)], 235, 285, F @ spin(math.pi / 2, 'X'))
    for i in range(9):
        p = a + d * ((i + .6) / 9)
        prism('dark', [(p.x - 34, -200), (p.x - 12, -200), (p.x + 10, p.z), (p.x - 8, p.z)], 240, 280, F @ spin(math.pi / 2, 'X'))
        slab('slat', p.x - 22, p.x + 22, -288, -284, p.z + 14, p.z + 19, F, 0)
    # Low houses along the horizon, fewer and fewer.
    for i in range(46):
        x = math.copysign(R.uniform(900, 3300), R.random() - .45)
        h = R.uniform(30, 150) * (1 - abs(x) / 4200)
        w = R.uniform(40, 150)
        shell(F @ move(x, R.uniform(-300, 300), -160), cut(w, 80, 16), 160 + h, R.choice(('dark', 'slate')), 6)
        lights(F, x - w * .4, x + w * .4, -345, h * .6, max(1, int(w / 26)), 9, 5, .6)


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
