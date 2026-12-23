"""The big masses of the showcase's places, built by script in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_masses.py -- apps/mvp/models [city]

Writes city.glb: every node is one kind of mass or one module of the rift's
wall, drawn many times by the page (src/masses.mjs). The main volumes come
from masses.json, which the colliders are made from too; this script adds
what makes a kilometre read as a kilometre: ledges, ribs, slots, pipes,
gantries, hangar mouths, a few lamps. No outside assets, no picture
textures, clean materials. Metres, x right, y up, -z forward.
"""
import json
import math
import os
import random
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import make_models as kit  # noqa: E402
from make_models import P, material, save, start  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
VOL = json.load(open(os.path.join(HERE, 'masses.json'), encoding='utf8'))

kit.MATS.update({
    # Cold dark hulls, a paler concrete, steel; the haze makes them warm.
    'm_hull': (0x4B4F55, 0.82, 0.05), 'm_pale': (0x77746D, 0.88, 0.0), 'm_dark': (0x2A2D31, 0.7, 0.15),
    'm_steel': (0x5E6266, 0.5, 0.45), 'm_deck': (0x55565A, 0.92, 0.0),
    # Lights: the page swaps them for glowing surfaces.
    'm_lamp': (0xFFB566, 0.5, 0.0), 'm_cold': (0xCFE4FF, 0.5, 0.0), 'm_mouth': (0xFF9A48, 0.5, 0.0),
})


class Mass:
    """One node: boxes, prisms and tubes gathered by material, flat shaded."""

    def __init__(self, name, seed=1):
        self.name, self.by, self.r = name, {}, random.Random(seed)
        self.k = 1.0  # how proud the dress stands: small on walls people walk by

    def put(self, mat, verts, faces):
        v, f = self.by.setdefault(mat, ([], []))
        n = len(v)
        v += verts
        f += [tuple(n + i for i in q) for q in faces]

    def box(self, a, b, mat, ch=0.0, top=None):
        """A box from corner a to corner b; `ch` cuts its upright edges, `top`: how far the top face is drawn in [x, z]."""
        x0, y0, z0 = (min(p, q) for p, q in zip(a, b))
        x1, y1, z1 = (max(p, q) for p, q in zip(a, b))
        tx, tz = top or (0, 0)

        def ring(y, dx, dz):
            X0, X1, Z0, Z1 = x0 + dx, x1 - dx, z0 + dz, z1 - dz
            if ch <= 0:
                return [(X0, y, Z0), (X1, y, Z0), (X1, y, Z1), (X0, y, Z1)]
            c = min(ch, (X1 - X0) / 2.01, (Z1 - Z0) / 2.01)
            return [(X0 + c, y, Z0), (X1 - c, y, Z0), (X1, y, Z0 + c), (X1, y, Z1 - c), (X1 - c, y, Z1), (X0 + c, y, Z1), (X0, y, Z1 - c), (X0, y, Z0 + c)]
        lo, hi = ring(y0, 0, 0), ring(y1, tx, tz)
        n = len(lo)
        self.put(mat, lo + hi, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)])

    def prism(self, prof, axis, a, b, mat):
        """A profile pulled along an axis from a to b. axis 'x': [(z, y)…], 'z': [(x, y)…]."""
        n = len(prof)
        at = (lambda p, w: (w, p[1], p[0])) if axis == 'x' else (lambda p, w: (p[0], p[1], w))
        v = [at(p, a) for p in prof] + [at(p, b) for p in prof]
        self.put(mat, v, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)])

    def tube(self, a, b, r, mat, n=10, r2=None):
        r2 = r if r2 is None else r2
        d = [q - p for p, q in zip(a, b)]
        L = math.sqrt(sum(c * c for c in d))
        d = [c / L for c in d]
        u = (0, 1, 0) if abs(d[1]) < 0.9 else (1, 0, 0)
        w = (d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0])
        lw = math.sqrt(sum(c * c for c in w))
        w = [c / lw for c in w]
        q = (d[1] * w[2] - d[2] * w[1], d[2] * w[0] - d[0] * w[2], d[0] * w[1] - d[1] * w[0])
        ring = lambda c, rr: [tuple(c[k] + (w[k] * math.cos(math.tau * i / n) + q[k] * math.sin(math.tau * i / n)) * rr for k in range(3)) for i in range(n)]
        self.put(mat, ring(a, r) + ring(b, r2), [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)])

    # ---- the relief of a wall: `side` is one of -x +x -z +z of a volume v

    def on(self, v, side, u0, u1, y0, y1, d, mat, sink=0.5, ch=0.0):
        """A plate on a side of the volume v: u along the side, d proud of it."""
        d *= self.k
        x0, _, z0, x1, _, z1 = v
        if side == '-x':
            self.box((x0 - d, y0, u0), (x0 + sink, y1, u1), mat, ch)
        elif side == '+x':
            self.box((x1 - sink, y0, u0), (x1 + d, y1, u1), mat, ch)
        elif side == '-z':
            self.box((u0, y0, z0 - d), (u1, y1, z0 + sink), mat, ch)
        else:
            self.box((u0, y0, z1 - sink), (u1, y1, z1 + d), mat, ch)

    def clad(self, v, sides=('-x', '+x', '-z', '+z'), ribs=60, band=95, lamps=5, mouths=0, y0=None, fine=True):
        """The dress of a big volume: uneven ribs, deep ledges at uneven heights, slots with a rare light, hangar mouths. `fine`: louvres, pipes, housings."""
        R = self.r
        vx0, vy0, vz0, vx1, vy1, vz1 = v
        lo = max(vy0, 0) if y0 is None else y0
        H = vy1 - lo
        # The ledges run round the whole volume; a side without a dress stands against something: nothing sticks out there.
        def around(d):
            return [d if s in sides else 0 for s in ('-x', '-z', '+x', '+z')]
        y = lo + band * R.uniform(0.5, 1.0)
        ledges = []
        while y < vy1 - 25:
            h, d = R.choice([(5, 5), (9, 7), (14, 4)] if self.k == 1 else [(1.2, 1.2), (3, 0.8)])
            a, b, c, e = around(d)
            self.box((vx0 - a, y, vz0 - b), (vx1 + c, y + h, vz1 + e), 'm_dark' if h < 8 else 'm_steel')
            ledges.append((y, y + h, d))
            y += band * R.uniform(0.6, 1.5)
        # A cornice and a parapet.
        c = 6 * self.k
        q = around(c)
        self.box((vx0 - q[0], vy1 - 10 * max(self.k, 0.3), vz0 - q[1]), (vx1 + q[2], vy1 + (3 if self.k == 1 else 1.2), vz1 + q[3]), 'm_dark')
        for s in sides:
            a, b = (vz0, vz1) if 'x' in s else (vx0, vx1)
            W = b - a
            n = max(2, round(W / ribs))
            step = W / n
            # Ribs: each bay has its own depth, some bays are recessed panels.
            for i in range(n + 1):
                u = a + i * step
                w = R.uniform(3.5, 9) * (1 if self.k == 1 else 0.3)
                top = vy1 - (0 if R.random() < 0.6 else H * R.uniform(0.1, 0.45))
                self.on(v, s, max(a, u - w), min(b, u + w), lo, top, R.uniform(6, 15), 'm_pale' if R.random() < 0.25 else 'm_hull', ch=2.5 if fine else 0)
            for i in range(n if fine else 0):
                pad = 9 if self.k == 1 else 2.6
                u0, u1 = a + i * step + pad, a + (i + 1) * step - pad
                if u1 - u0 < (12 if self.k == 1 else 4):
                    continue
                k = R.random()
                if k < 0.35:
                    # A tall louvre: thin fins across a dark bay.
                    y0_, y1_ = lo + H * R.uniform(0.05, 0.5), 0
                    y1_ = min(vy1 - 20 * max(self.k, 0.2), y0_ + R.uniform(60, 190) * (1 if self.k == 1 else 0.25))
                    self.on(v, s, u0, u1, y0_, y1_, 0.6, 'm_dark')
                    yy = y0_ + 4
                    while yy < y1_ - 3:
                        self.on(v, s, u0, u1, yy, yy + 1.6, 3.2, 'm_steel')
                        yy += 9 if self.k == 1 else 3.4
                elif k < 0.6:
                    # Pipes running up the bay.
                    for q in range(R.randint(1, 3)):
                        u = R.uniform(u0 + 3, u1 - 3)
                        r = R.uniform(1.4, 3.4) * (1 if self.k == 1 else 0.16)
                        off = r + self.k
                        c = {'-x': (vx0 - off, u), '+x': (vx1 + off, u), '-z': (u, vz0 - off), '+z': (u, vz1 + off)}[s]
                        self.tube((c[0], lo, c[1]), (c[0], lo + H * R.uniform(0.3, 0.95), c[1]), r, 'm_steel', 8)
                elif k < 0.8:
                    # A blister: a housing on the wall with its own ledge.
                    yy = lo + H * R.uniform(0.1, 0.8)
                    hh = min(R.uniform(18, 60) * (1 if self.k == 1 else 0.4), vy1 - yy - 12 * self.k)
                    if hh > (10 if self.k == 1 else 4):
                        self.on(v, s, u0, u1, yy, yy + hh, R.uniform(8, 20), 'm_pale' if R.random() < 0.4 else 'm_hull', ch=4)
                        self.on(v, s, u0 + 2, u1 - 2, yy + hh * 0.42, yy + hh * 0.42 + (1.8 if self.k == 1 else 0.5), 20.4, 'm_lamp' if R.random() < 0.4 else 'm_dark')
            # Rare lights: short slots at the ledges, never a grid.
            for _ in range(lamps):
                ly = lo + H * R.uniform(0.03, 0.97) if not ledges else R.choice(ledges)[1] + 2.2
                u = R.uniform(a + 6, b - 20)
                self.on(v, s, u, u + R.choice([4, 7, 14]) * (1 if self.k == 1 else 0.5), ly, ly + (1.5 if self.k == 1 else 0.5), 15.6, 'm_lamp' if R.random() < 0.8 else 'm_cold', sink=16)
            # Hangar mouths: a lit throat behind a thick frame, a deck in front.
            for _ in range(mouths):
                w, h = R.choice([(60, 26), (46, 20), (90, 34)])
                if w + 20 > W:
                    continue
                u = R.uniform(a + 10, b - w - 10)
                y = lo + H * R.uniform(0.12, 0.75)
                self.mouth(v, s, u, y, w, h)

    def mouth(self, v, s, u, y, w, h, deck=34):
        self.on(v, s, u - 6, u + w + 6, y + h, y + h + 8, 18, 'm_dark')
        self.on(v, s, u - 6, u, y, y + h, 18, 'm_dark')
        self.on(v, s, u + w, u + w + 6, y, y + h, 18, 'm_dark')
        self.on(v, s, u, u + w, y, y + h, 1.0, 'm_mouth')
        self.on(v, s, u - 10, u + w + 10, y - 7, y, deck, 'm_deck')
        for k in range(2):
            self.on(v, s, u - 8 + k * (w + 14), u - 6 + k * (w + 14), y, y + 1.2, deck - 1, 'm_lamp')

    def roof(self, v, n=6, masts=1):
        """Plant on a roof: vents, ducts, boxes, a mast."""
        R = self.r
        x0, _, z0, x1, y, z1 = v
        w, d = x1 - x0, z1 - z0
        for _ in range(n):
            a, b = R.uniform(0.08, 0.3) * w, R.uniform(0.08, 0.3) * d
            x, z, h = R.uniform(x0 + 6, x1 - a - 6), R.uniform(z0 + 6, z1 - b - 6), R.uniform(8, 34)
            self.box((x, y, z), (x + a, y + h, z + b), R.choice(['m_dark', 'm_hull', 'm_steel']), 2)
        for _ in range(masts):
            x, z, h = R.uniform(x0 + 15, x1 - 15), R.uniform(z0 + 15, z1 - 15), R.uniform(60, 130)
            self.box((x - 3, y, z - 3), (x + 3, y + h, z + 3), 'm_dark', top=(2, 2))

    def done(self):
        root = None
        for mat, (v, f) in self.by.items():
            me = bpy.data.meshes.new(self.name)
            me.from_pydata([P(*p) for p in v], [], f)
            me.validate()
            me.materials.append(material(mat))
            o = bpy.data.objects.new(self.name, me)
            bpy.context.collection.objects.link(o)
            if root is None:
                root = o
            else:
                o.select_set(False)
        # One object per node: join by material slots.
        bpy.ops.object.select_all(action='DESELECT')
        obs = [o for o in bpy.context.collection.objects if o.name.split('.')[0] == self.name and o.type == 'MESH']
        for o in obs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        if len(obs) > 1:
            bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        o.name = o.data.name = self.name
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        print(f'  {self.name}: {sum(len(p.vertices) - 2 for p in o.data.polygons)} triangles')
        return o


# ------------------------------------------------------------------ the city

GAP = 24          # the rift's bank, metres: from the top edge of the ground to the wall's face
DEEP = 500        # how far down a wall module goes


def bodies(m, name, mat='m_hull', ch=6):
    for v in VOL[name]:
        m.box(v[:3], v[3:], mat, ch)
    return VOL[name]


def gate():
    """«Каскад»: the megadock, a gate two legs and a lintel wide, ships go through it."""
    m = Mass('gate', 7)
    v = bodies(m, 'gate', ch=10)
    m.clad(v[0], ribs=74, band=120, lamps=9, mouths=2)
    m.clad(v[1], ribs=74, band=130, lamps=9, mouths=2)
    m.clad(v[2], ('-x', '+x'), ribs=66, band=90, lamps=8, y0=880)
    m.clad(v[3], ribs=60, band=60, lamps=3, y0=1150)
    for i in (4, 5, 6, 7, 8, 9):
        m.clad(v[i], ribs=50, band=80, lamps=3, mouths=1 if i in (4, 6) else 0)
        m.roof(v[i], 4, 0)
    m.roof(v[0], 5, 2)
    m.roof(v[1], 9, 3)
    m.roof(v[3], 7, 2)
    # The throat: a deep dark frame round the opening, guide lights down both legs, the crane rails under the lintel.
    for z, s in ((-330, 1), (330, -1)):
        for x in (-236, 224):
            m.box((x, 0, z - 14), (x + 12, 880, z + 14), 'm_dark')
        for y in range(60, 860, 80):
            m.box((-238, y, z + s * 15), (-236, y + 26, z + s * 17), 'm_cold')
    for z in (-200, -70, 70, 200):
        m.box((-250, 846, z - 9), (250, 880, z + 9), 'm_steel')
    for x, z, h in ((-90, -140, 210), (60, 110, 320)):
        m.box((x - 40, 822, z - 60), (x + 40, 846, z + 60), 'm_dark', 4)
        for a in (-26, 26):
            m.tube((x + a, 846 - h, z), (x + a, 822, z), 1.4, 'm_steel', 6)
        m.box((x - 44, 830 - h, z - 26), (x + 44, 846 - h, z + 26), 'm_steel', 3)
    # Berths on both legs, lit along their edges.
    for i in (10, 11, 12, 13):
        x0, y0, z0, x1, y1, z1 = v[i]
        e = z1 if z0 < 0 else z0
        m.box((x0, y1, e - 1.2), (x1, y1 + 1, e + 1.2), 'm_lamp')
        for x in range(int(x0) + 30, int(x1), 95):
            m.box((x, y0 - 60, min(z0, z1)), (x + 12, y0, max(z0, z1)), 'm_dark')
    m.done()


def slab():
    m = Mass('slab', 21)
    v = bodies(m, 'slab')
    m.clad(v[0], ribs=78, band=85, lamps=6, mouths=1)
    m.clad(v[1], ribs=70, band=110, lamps=5, mouths=1)
    m.clad(v[2], ribs=62, band=100, lamps=4)
    m.clad(v[3], ribs=50, band=60, lamps=2)
    for q in v:
        m.roof(q, 4, 1 if q is v[3] else 0)
    m.done()


def comb():
    m = Mass('comb', 5)
    v = bodies(m, 'comb')
    m.clad(v[0], ('-z', '+z'), ribs=80, band=120, lamps=4)
    for q in v[1:]:
        m.clad(q, ribs=56, band=105, lamps=3, mouths=0)
        m.roof(q, 3, 1)
    # Gantries tie the fins together.
    for x0, x1, y, z in ((-310, -220, 300, 90), (-140, -50, 210, -80), (40, 130, 330, 70), (210, 310, 260, -90)):
        m.box((x0 - 2, y, z - 11), (x1 + 2, y + 16, z + 11), 'm_steel', 2)
        m.box((x0, y + 6, z + 11), (x1, y + 7.6, z + 11.6), 'm_lamp')
    m.done()


def anvil():
    m = Mass('anvil', 33)
    v = bodies(m, 'anvil')
    m.clad(v[0], ribs=60, band=120, lamps=4, mouths=1)
    m.clad(v[1], ribs=64, band=90, lamps=8, mouths=2, y0=620)
    m.clad(v[2], ribs=60, band=60, lamps=3, y0=860)
    for q in (v[3], v[4]):
        m.clad(q, ribs=45, band=90, lamps=2)
        m.roof(q, 2, 0)
    m.roof(v[1], 6, 0)
    m.roof(v[2], 6, 3)
    # Struts under the head, vents in its underside.
    for sx in (-1, 1):
        for sz in (-1, 0, 1):
            m.tube((sx * 150, 480, sz * 100), (sx * 290, 622, sz * 170), 9, 'm_steel', 8)
        for z in (-140, 0, 140):
            m.box((sx * 240 - 40, 612, z - 40), (sx * 240 + 40, 622, z + 40), 'm_dark')
            m.box((sx * 240 - 30, 610.6, z - 1.5), (sx * 240 + 30, 612.2, z + 1.5), 'm_lamp')
    m.done()


def span():
    """A mass that stands across the rift, its belly over the drop."""
    m = Mass('span', 11)
    v = bodies(m, 'span')
    m.clad(v[0], ('-x', '+x', '-z'), ribs=55, band=80, lamps=4)
    m.clad(v[1], ('-x', '+x', '+z'), ribs=55, band=80, lamps=4)
    m.clad(v[2], ('-x', '+x'), ribs=52, band=70, lamps=6, mouths=1, y0=110)
    m.clad(v[3], ribs=48, band=50, lamps=2, y0=330)
    m.roof(v[3], 5, 2)
    m.roof(v[1], 3, 0)
    for x in (-96, -32, 32, 96):
        m.box((x - 7, 88, -134), (x + 7, 112, 134), 'm_dark')
    for z in (-90, 0, 90):
        m.box((-100, 86.6, z - 1.5), (100, 88.4, z + 1.5), 'm_lamp')
    m.done()


def duct():
    """A run of the city's great mains, 800 m long on piers: trains, cargo and air go inside it from mass to mass."""
    m = Mass('duct', 19)
    v = VOL['duct']
    m.prism([(-45, 62), (-30, 40), (30, 40), (45, 62), (45, 126), (26, 150), (-26, 150), (-45, 126)], 'x', -400, 400, 'm_hull')
    for q in v[1:]:
        m.box(q[:3], q[3:], 'm_hull', 6)
        m.box((q[0] - 8, 26, q[2] - 14), (q[3] + 8, 42, q[5] + 14), 'm_dark')
    for x in range(-390, 400, 60):
        w = m.r.choice([5, 8, 12])
        m.prism([(-50, 60), (-33, 36), (33, 36), (50, 60), (50, 128), (29, 156), (-29, 156), (-50, 128)], 'x', x, x + w, 'm_dark' if w < 8 else 'm_pale')
    for z in (-1, 1):
        m.box((-400, 92, z * 45 - 2.5), (400, 99, z * 45 + 2.5), 'm_dark')
        m.tube((-400, 74, z * 49), (400, 74, z * 49), 4.5, 'm_steel', 8)
        for _ in range(4):
            x = m.r.uniform(-380, 340)
            m.box((x, 94, z * 47.4 - 0.6), (x + m.r.choice([12, 26]), 96.4, z * 47.4 + 0.6), 'm_lamp')
    for _ in range(5):
        x = m.r.uniform(-380, 330)
        m.box((x, 148, -18), (x + m.r.uniform(18, 50), 148 + m.r.uniform(8, 26), 18), 'm_steel', 3)
    m.done()


def far():
    for name, seed in (('far_a', 3), ('far_b', 14), ('far_c', 25)):
        m = Mass(name, seed)
        for v in bodies(m, name, ch=8):
            m.clad(v, ribs=110, band=150, lamps=1, fine=False)
            m.roof(v, 1, 1)
        m.done()


HUB = json.load(open(os.path.join(HERE, 'hub.json'), encoding='utf8'))


def roof(m, x0, z0, x1, z1, y, busy, n):
    """A working roof seen from the flat's window: housings, ducts, fans, stacks, a door the size of a person."""
    R = m.r

    def free(a, c, e, d):
        return x0 + .6 < a and e < x1 - .6 and z0 + .6 < c and d < z1 - .6 and not any(a < b[2] and e > b[0] and c < b[3] and d > b[1] for b in busy)
    done = 0
    for _ in range(n * 6):
        if done >= n:
            break
        k = R.random()
        w, d, h = (R.uniform(4, 12), R.uniform(2.5, 6), R.uniform(1.2, 3.6)) if k < .5 else (R.uniform(10, 34), R.uniform(.8, 2), R.uniform(.7, 1.4)) if k < .8 else (R.uniform(3, 4.6),) * 2 + (R.uniform(.8, 1.4),)
        if R.random() < .4:
            w, d = d, w
        x, z = R.uniform(x0, max(x0 + .1, x1 - w)), R.uniform(z0, max(z0 + .1, z1 - d))
        if not free(x - .5, z - .5, x + w + .5, z + d + .5):
            continue
        done += 1
        busy.append((x - .4, z - .4, x + w + .4, z + d + .4))
        if k < .5:
            m.box((x, y, z), (x + w, y + h, z + d), R.choice(['m_hull', 'm_dark', 'm_steel', 'm_pale']), .3)
            m.box((x + .4, y + h, z + .4), (x + w - .4, y + h + .3, z + d - .4), 'm_dark')
            if h > 2.4:
                m.box((x + w * .5 - .6, y, z + d - .02), (x + w * .5 + .6, y + 2.2, z + d + .14), 'm_dark')
                m.box((x + w * .5 - .5, y + 2.3, z + d), (x + w * .5 + .5, y + 2.42, z + d + .2), 'm_lamp')
            for i in range(int(w / 1.6)):
                m.box((x + .5 + i * 1.6, y + h * .35, z - .08), (x + 1.4 + i * 1.6, y + h * .8, z), 'm_steel')
        elif k < .8:
            m.box((x, y + .5, z), (x + w, y + .5 + h, z + d), 'm_steel' if R.random() < .6 else 'm_pale', .15)
            L = max(w, d)
            for i in range(int(L / 4) + 1):
                q = i * 4
                a = (x + q, z - .1) if w > d else (x - .1, z + q)
                e = (min(x + w, x + q + .35), z + d + .1) if w > d else (x + w + .1, min(z + d, z + q + .35))
                m.box((a[0], y, a[1]), (e[0], y + .62 + h, e[1]), 'm_dark')
        else:
            c = (x + w / 2, z + d / 2)
            m.tube((c[0], y, c[1]), (c[0], y + h, c[1]), w / 2, 'm_dark', 18)
            m.tube((c[0], y + h, c[1]), (c[0], y + h + .2, c[1]), w / 2 + .15, 'm_steel', 18)
            for i in range(3):
                a = math.pi * i / 3
                m.box((c[0] - w * .45 * abs(math.cos(a)) - .12, y + h + .2, c[1] - w * .45 * abs(math.sin(a)) - .12), (c[0] + w * .45 * abs(math.cos(a)) + .12, y + h + .32, c[1] + w * .45 * abs(math.sin(a)) + .12), 'm_steel')
    for _ in range(max(2, n // 9)):
        x, z = R.uniform(x0 + 3, x1 - 3), R.uniform(z0 + 3, z1 - 3)
        if free(x - 1, z - 1, x + 1, z + 1):
            h = R.uniform(4, 9)
            m.tube((x, y, z), (x, y + h, z), .55, 'm_steel', 12)
            m.tube((x, y + h * .8, z), (x, y + h * .86, z), .75, 'm_dark', 12)
    # A walkway with its lamps along the long side.
    for x in range(int(x0) + 8, int(x1) - 6, 14):
        if free(x - .3, z0 + 1, x + .3, z0 + 1.6):
            m.box((x - .06, y, z0 + 1.2), (x + .06, y + 1.1, z0 + 1.32), 'm_dark')
            m.box((x - .3, y + 1.1, z0 + 1.1), (x + .3, y + 1.22, z0 + 1.42), 'm_lamp')


def strelka():
    """The port over the walk: roofs that work, blank masses on them, the port authority, the outer sides of the berth."""
    m = Mass('strelka', 17)
    m.k = 0.16
    v, blocks, rooms = VOL['strelka'], HUB['blocks'], [r['box'] for r in HUB['rooms']]
    lane = (-44, -13.5, 340, 1.5)  # the metro runs over the roofs here
    busy = [(q[0] - 1, q[2] - 1, q[3] + 1, q[5] + 1) for q in v if q[1] < 18] + [lane, (10, -96, 66, -48), (33, -48, 56, -12), (4, -42.5, 14, -25.5), (65, -73, 73, -62.5)]
    for q in blocks:
        x0, y0, z0, x1, y1, z1 = q
        if (x0, z0) == (21, -100):
            # The stop of the line hangs here (make_stop.py): the wall is under it and over it.
            m.box((x0, y0 - 30, z0), (x1, -1.35, z1), 'm_hull', .4)
            m.box((x0, 5.6, z0), (x1, y1, z1), 'm_hull', .4)
            m.clad((x0, 5.6, z0, x1, y1, z1), ('-z',), ribs=11, band=19, lamps=2, y0=6)
        elif not any(r[0] < x1 and r[3] > x0 and r[2] < z1 and r[5] > z0 for r in rooms):
            m.box((x0, y0 - 30 if min(abs(z0), abs(z1)) > 95 else y0, z0), (x1, y1, z1), 'm_hull', .4)
            m.clad(q, ('+z',) if z1 > 90 and x1 < 340 else ('-z',) if z0 < -90 and x1 < 340 else ('+x', '-z', '+z'), ribs=11, band=19, lamps=2, y0=.4)
        else:
            # Rooms inside: only the roof is drawn, with its openings; it is cut round them.
            xs, zs = sorted({x0, x1} | {c for r in rooms if r[4] > y1 for c in (r[0], r[3]) if x0 < c < x1}), sorted({z0, z1} | {c for r in rooms if r[4] > y1 for c in (r[2], r[5]) if z0 < c < z1})
            for a, e in zip(xs, xs[1:]):
                for c, d in zip(zs, zs[1:]):
                    if not any(r[4] > y1 and r[0] < e - .01 and r[3] > a + .01 and r[2] < d - .01 and r[5] > c + .01 for r in rooms):
                        m.box((a, y1 - .5, c), (e, y1, d), 'm_hull')
        roof(m, x0, z0, x1, z1, y1, busy, int((x1 - x0) * (z1 - z0) / 85))
    # A parapet round the lift's well (the court over «Двор 7» has its own: make_court.py).
    for r in rooms:
        if r[4] > 12 and r[0] > 60:
            for a, b in (((r[0] - .5, r[2] - .5), (r[3] + .5, r[2])), ((r[0] - .5, r[5]), (r[3] + .5, r[5] + .5)), ((r[3], r[2]), (r[3] + .5, r[5]))):
                m.box((a[0], 12, a[1]), (b[0], 13.1, b[1]), 'm_dark', .05)
    x0, _, z0, x1, y1, z1 = next(r['box'] for r in HUB['rooms'] if r['id'] == 'lift_well')
    m.box((x0, 0, z0 - .5), (x1 + .5, y1, z0), 'm_dark')
    m.box((x0, 0, z1), (x1 + .5, y1, z1 + .5), 'm_dark')
    m.box((x1, 0, z0), (x1 + .5, y1, z1), 'm_hull')
    m.box((x0, -.3, z0), (x1, 0, z1), 'm_dark')
    for y in (2.4, 5.4, 8.4):
        m.box((x1 - .1, y, z0 + 1), (x1, y + .2, z1 - 1), 'm_cold')
        m.box((x0 + 3.6, y + 1.1, z0 - .1), (x1, y + 1.7, z0 + .3), 'm_steel')
    for i, q in enumerate(v):
        m.box(q[:3], q[3:], 'm_hull', 1.2)
        W = (q[3] - q[0], q[5] - q[2])
        m.clad(q, ribs=min(16, max(6, min(W) / 3)), band=19, lamps=2 if max(W) > 40 else 1, y0=q[1] + .4)
        if W[0] > 34:
            roof(m, q[0], q[2], q[3], q[5], q[4], [(u[0] - 1, u[2] - 1, u[3] + 1, u[5] + 1) for u in v if abs(u[1] - q[4]) < 1], int(W[0] * W[1] / 160))
    # The control tower's cab: a band of cold light all round.
    x0, y0, z0, x1, y1, z1 = next(q for q in v if q[1] == 84)
    m.box((x0 - 1.4, y0 + 3, z0 - 1.4), (x1 + 1.4, y0 + 6.4, z1 + 1.4), 'm_cold')
    for x in range(int(x0), int(x1) + 2, 4):
        for z in (z0 - 1.6, z1 + 1.2):
            m.box((x - 0.2, y0 + 2.8, z), (x + 0.2, y0 + 6.6, z + 0.4), 'm_dark')
    for z in range(int(z0), int(z1) + 2, 4):
        for x in (x0 - 1.6, x1 + 1.2):
            m.box((x, y0 + 2.8, z - 0.2), (x + 0.4, y0 + 6.6, z + 0.2), 'm_dark')
    # The berth from outside: a wall and low works hung on brackets over the drop; their inner 3.6 m with the niches are drawn by make_pad.py.
    B = HUB['berth']
    for k, s in (('north', '-z'), ('south', '+z')):
        x0, y0, z0, x1, y1, z1 = B[k]
        q = (x0, y0, z0, x1, y1, z1 - 3.6) if k == 'north' else (x0, y0, z0 + 3.6, x1, y1 - .35, z1)
        m.box(q[:3], q[3:], 'm_hull', .3)
        m.box((x0, y0, z1 - 3.6 if k == 'north' else z0), (x1, -.12, z1 if k == 'north' else z0 + 3.6), 'm_hull', .3)
        m.clad(q, ('-x', s), ribs=9, band=14, lamps=2, y0=y0 + 1)
        for x in range(int(x0) + 6, int(x1), 12):
            zz = (q[2] + q[5]) / 2
            m.tube((x, y0, zz), (x1 + 2, y0 - (x1 - x) * .8 - 6, zz * .9), 1.3, 'm_dark', 8)
    for z in (-14, 0, 14):
        m.tube((B['deck'][0] + 6, -3, z), (B['deck'][3] + 2, -52, z), 1.5, 'm_dark', 8)
    # Ribs on the hab tower, two sides: the east one holds the flat's window and the lift, the south one looks over the court (make_court.py).
    m.clad((10, 12, -96, 66, 156, -48), ('-x', '-z'), ribs=9, band=36, lamps=2, y0=20)
    m.done()


def cascade():
    """The city's steps: three open decks from the port's street up to the gate."""
    m = Mass('cascade', 9)
    v = VOL['cascade']
    for i, q in enumerate(v):
        x0, y0, z0, x1, y1, z1 = q
        m.box(q[:3], (x1, y1, z1), 'm_hull', 5)
        m.box((x0 + 1, y1, z0 + 1), (x1, y1 + 0.3, z1 - 1), 'm_deck')
        # A deep front with a portal for the train and slots of light.
        m.clad((x0, max(y0, -40), z0, x1, y1, z1), ('-x', '-z', '+z'), ribs=46, band=42, lamps=5, mouths=2 if i else 0, y0=(0 if i == 0 else v[i - 1][4]))
        # The parapet and lamps along the edge.
        for z in (z0 + 1, z1 - 2.4):
            m.box((x0, y1, z), (x1, y1 + 2.2, z + 1.4), 'm_dark')
        for x in range(int(x0) + 20, int(x1) - 10, 40):
            for z in (z0 + 5, z1 - 5.6):
                m.box((x, y1, z), (x + 0.6, y1 + 12, z + 0.6), 'm_steel')
                m.box((x - 1.2, y1 + 12, z - 0.6), (x + 1.8, y1 + 12.6, z + 1.2), 'm_lamp')
    # Landing squares on the two upper decks, halls beside them.
    for cx, cz, y in ((820, -80, 70), (960, 70, 70), (1190, -230, 130), (1190, 190, 130), (1360, -20, 130)):
        m.box((cx - 34, y, cz - 34), (cx + 34, y + 1.4, cz + 34), 'm_dark')
        for a, b, c, d in ((-34, -34, 34, -32.8), (-34, 32.8, 34, 34), (-34, -34, -32.8, 34), (32.8, -34, 34, 34)):
            m.box((cx + a, y + 1.4, cz + b), (cx + c, y + 1.8, cz + d), 'm_lamp')
    for a, b in (((740, 70, 40), (800, 104, 120)), ((1010, 70, -130), (1070, 118, -30)), ((1110, 130, -60), (1160, 176, 60)), ((1400, 130, -340), (1490, 214, -150)), ((1400, 130, 130), (1490, 240, 310)),
                 ((360, 26, -84), (430, 60, -44)), ((560, 26, 30), (690, 66, 86))):
        m.box(a, b, 'm_hull', 4)
        m.clad((*a, *b), ribs=34, band=26, lamps=2, y0=a[1])
    m.box((334, 12, -10), (341, 32, 10), 'm_dark')
    m.box((333.4, 15, -8), (334.2, 28, 8), 'm_mouth')
    m.done()


def rift():
    """Modules of the rift's wall, 200 m long: x along the wall, z into the rift; the face stands at z 0, the ground's edge at z -24."""
    for name, seed in (('rift_a', 2), ('rift_b', 12), ('rift_c', 22), ('rift_d', 32)):
        m = Mass(name, seed)
        R = m.r
        # The body behind the face, the ledge at its top, the lip that closes the ground's edge.
        m.box((-101, -DEEP, -GAP - 2), (101, -23, 0), 'm_hull')
        m.box((-101, -23, -GAP + 3.4), (101, -22.4, 4), 'm_deck')
        m.box((-101, -26, 3), (101, -21, 5), 'm_dark')
        x = -100
        # Big buttresses of different depth and height: the wall is a row of machines, not a plane.
        while x < 96:
            w = R.choice([18, 26, 34, 48])
            w = min(w, 100 - x)
            d = R.choice([4, 9, 15, 22])
            y1 = R.choice([-34, -60, -96, -150])
            y0 = -R.choice([240, 330, 420, DEEP])
            if w > 8:
                m.box((x, y0, -1), (x + w - 3, y1, d), 'm_pale' if R.random() < 0.18 else 'm_hull', 3)
                m.box((x - 1, y1, -1), (x + w - 2, y1 + 3, d + 3), 'm_dark')
                if d > 10:
                    m.prism([(-1, y0), (d, y0), (-1, y0 - d * 2.2)], 'x', x, x + w - 3, 'm_dark')
                k = R.random()
                if k < 0.4:
                    yy = y1 - 18
                    while yy > max(y0, y1 - R.uniform(50, 160)):
                        m.box((x + 3, yy, d - 0.5), (x + w - 6, yy + 1.4, d + 2.2), 'm_steel')
                        yy -= 8
                elif k < 0.7 and w > 20:
                    for q in range(R.randint(1, 3)):
                        px = R.uniform(x + 4, x + w - 7)
                        r = R.uniform(1.2, 2.8)
                        m.tube((px, y0, d + r), (px, y1 - 4, d + r), r, 'm_steel', 8)
                if R.random() < 0.7:
                    ly = R.uniform(max(y0, -260), y1 - 6)
                    m.box((x + 4, ly, d - 0.5), (x + 4 + R.choice([3, 6, 12]), ly + 1.4, d + 1), 'm_lamp')
            x += w
        # Galleries along the wall: long ledges with a rail of light here and there.
        for y in sorted(R.sample([-58, -92, -128, -170, -214, -262, -318, -380], 5)):
            d = R.uniform(8, 26)
            a, b = sorted((R.uniform(-100, 100), R.uniform(-100, 100)))
            if b - a < 50:
                a, b = -100, 100
            m.box((a, y, -1), (b, y + 4, d), 'm_dark')
            m.box((a, y + 4, d - 1.2), (b, y + 5.2, d - 0.6), 'm_steel')
            if R.random() < 0.6:
                m.box((a + 4, y - 0.8, d - 3), (min(b, a + R.uniform(30, 110)), y, d - 2.2), 'm_lamp')
        # Hangar mouths, a landing arm.
        if name in ('rift_b', 'rift_d'):
            y = -112 if name == 'rift_b' else -76
            m.mouth((-100, -DEEP, -20, 100, 0, 23), '+z', -30, y, 62, 26, deck=52)
        # Horizontal mains.
        for _ in range(3):
            y, r = R.uniform(-400, -40), R.uniform(2, 5)
            m.tube((-101, y, r + 5), (101, y, r + 5), r, 'm_steel', 10)
            for px in range(-90, 100, 45):
                m.box((px - 1.5, y - r - 2, -1), (px + 1.5, y + r + 1, r + 5), 'm_dark')
        m.done()
    # The plain module for the far reaches.
    m = Mass('rift_far', 42)
    m.box((-101, -DEEP, -GAP - 2), (101, -23, 0), 'm_hull')
    m.box((-101, -26, -GAP + 3), (101, -22, 5), 'm_dark')
    for x, w, d, y in ((-92, 40, 14, -40), (-30, 24, 8, -90), (14, 50, 18, -60), (74, 20, 10, -130)):
        m.box((x, -DEEP, -1), (x + w, y, d), 'm_hull')
        m.box((x - 1, y, -1), (x + w + 1, y + 4, d + 3), 'm_dark')
    for y in (-120, -210, -310):
        m.box((-100, y, -1), (100, y + 5, 12), 'm_dark')
    m.box((-60, -100, 11), (-46, -98, 13), 'm_lamp')
    m.box((30, -190, 17), (52, -188, 19), 'm_lamp')
    m.done()
    # The lip: a paved strip that covers the ground's edge.
    m = Mass('rift_lip', 1)
    m.box((-101, -27, -GAP - 18), (101, 0.06, -GAP + 3.6), 'm_deck')
    m.box((-101, 0.06, -GAP + 2.4), (101, 1.3, -GAP + 3.4), 'm_dark')
    for x in range(-80, 100, 40):
        m.box((x, 0.06, -GAP + 1.2), (x + 0.5, 9, -GAP + 1.7), 'm_steel')
        m.box((x - 1, 9, -GAP + 1), (x + 1.5, 9.5, -GAP + 2.4), 'm_lamp')
    m.done()
    # A corner buttress where the wall turns.
    m = Mass('rift_pier', 8)
    m.box((-26, -DEEP, -26), (26, -20, 26), 'm_hull', 9)
    for y in (-60, -140, -230, -330):
        m.box((-30, y, -30), (30, y + 6, 30), 'm_dark', 10)
    m.box((-31, -138, -8), (31, -136, 8), 'm_lamp')
    m.done()
    # A landing platform on a bracket out of the wall: z 0 at the wall's face.
    m = Mass('rift_pad', 6)
    m.box((-38, -6, -4), (38, 0, 86), 'm_deck', 8)
    m.box((-40, -9, -4), (40, -5, 88), 'm_dark', 9)
    for x in (-24, 24):
        m.prism([(-4, -9), (78, -9), (60, -16), (-4, -64)], 'x', x - 4, x + 4, 'm_hull')
    for a, b, c, d in ((-26, 18, 26, 19.2), (-26, 74.8, 26, 76), (-26, 18, -24.8, 76), (24.8, 18, 26, 76)):
        m.box((a, 0, b), (c, 0.3, d), 'm_lamp')
    for x in (-36, 34.6):
        m.box((x, 0, 0), (x + 1.4, 14, 1.4), 'm_steel')
        m.box((x - 1, 14, -1), (x + 2.4, 15, 2.4), 'm_cold')
    m.box((-30, 0, -4), (30, 20, 6), 'm_hull', 3)
    m.box((-20, 1, 5.6), (20, 14, 6.4), 'm_mouth')
    m.done()
    # A bridge between the walls, 208 m, z along it.
    m = Mass('rift_bridge', 4)
    m.box((-17, -12, -104), (17, 0, 104), 'm_hull', 3)
    m.box((-15, 0, -104), (15, 0.4, 104), 'm_deck')
    for s in (-1, 1):
        m.box((s * 17 - 1.2, 0, -104), (s * 17 + 1.2, 9, 104), 'm_steel')
        m.box((s * 18.4 - 0.4, 3, -100), (s * 18.4 + 0.4, 4.2, 100), 'm_lamp')
        for z in range(-96, 104, 24):
            m.box((s * 18 - 2, -16, z - 3), (s * 18 + 2, 11, z + 3), 'm_dark')
    m.prism([(-104, -12), (104, -12), (70, -30), (-70, -30)], 'x', -6, 6, 'm_dark')
    m.done()


def ground():
    """400 m tiles of the works that cover the ground between the masses: plant, trenches, mains; no houses, no streets."""
    for name, seed in (('works_a', 51), ('works_b', 61), ('works_c', 71)):
        m = Mass(name, seed)
        R = m.r
        # A raised plate with trenches cut between its parts.
        cuts = sorted(R.sample(range(-150, 160, 30), 3))
        xs = [-200] + cuts + [200]
        for a, b in zip(xs, xs[1:]):
            zc = R.uniform(-90, 90)
            for z0, z1 in ((-200, zc - 9), (zc + 9, 200)):
                h = R.choice([10, 16, 24, 34])
                m.box((a + 6, -20, z0 + 2), (b - 6, h, z1 - 2), R.choice(['m_hull', 'm_hull', 'm_pale', 'm_dark']), 4)
                w, d = b - a - 12, z1 - z0 - 4
                for _ in range(5):
                    p, q = R.uniform(0.12, 0.4) * w, R.uniform(0.08, 0.3) * d
                    x, z = R.uniform(a + 8, b - 8 - p), R.uniform(z0 + 4, z1 - 4 - q)
                    t = R.choice([6, 10, 18, 30])
                    m.box((x, h, z), (x + p, h + t, z + q), R.choice(['m_dark', 'm_hull', 'm_steel']), 2)
                    if R.random() < 0.3:
                        m.box((x + p * 0.3, h + t * 0.5, z - 0.6), (x + p * 0.3 + 5, h + t * 0.5 + 1.2, z + 1), 'm_lamp')
                for _ in range(2):
                    z = R.uniform(z0 + 8, z1 - 8)
                    m.tube((a + 7, h + 5, z), (b - 7, h + 5, z), R.uniform(1.6, 3.4), 'm_steel', 8)
        for x in cuts:
            m.box((x - 4, -2, -200), (x + 4, 1.5, 200), 'm_dark')
            m.box((x - 0.8, 1.5, -190), (x + 0.8, 2.1, 190), 'm_lamp' if R.random() < 0.4 else 'm_steel')
        m.done()


    for name, seed in (('works_far_a', 81), ('works_far_b', 91)):
        m = Mass(name, seed)
        R = m.r
        for a, b in ((-200, -70), (-58, 60), (72, 200)):
            zc = R.uniform(-80, 80)
            for z0, z1 in ((-198, zc - 8), (zc + 8, 198)):
                h = R.choice([10, 16, 24, 34])
                m.box((a, -20, z0), (b, h, z1), R.choice(['m_hull', 'm_hull', 'm_pale', 'm_dark']))
                for _ in range(2):
                    p, q = R.uniform(0.2, 0.5) * (b - a), R.uniform(0.15, 0.4) * (z1 - z0)
                    x, z = R.uniform(a + 4, b - 4 - p), R.uniform(z0 + 4, z1 - 4 - q)
                    m.box((x, h, z), (x + p, h + R.choice([10, 18, 30]), z + q), R.choice(['m_dark', 'm_hull', 'm_steel']))
        m.box((64, 0, -40), (66, 3, 60), 'm_lamp')
        m.done()


def city():
    start()
    gate()
    slab()
    comb()
    anvil()
    span()
    duct()
    far()
    strelka()
    cascade()
    rift()
    ground()
    save('city', normals=False)  # flat faces: the page's shader finds them itself, the file is a third of the size


if __name__ == '__main__':
    rest = sys.argv[sys.argv.index('--') + 2:] if '--' in sys.argv else []
    for name in rest or ['city']:
        globals()[name]()
