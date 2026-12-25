"""The things you use from half a metre, built by script in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_items.py -- apps/mvp/models

Writes items.glb: the terminal (`kiosk` stands free, `kiosk_wall` against a
wall, `head` is the screen's housing with its key shelf, its origin at the
screen's centre), the workbench (`bench` and the holder's joints `arm`,
`elbow`, `grip`), what is put together on it step by step (`power_0`…`power_3`,
`drive_0`…`drive_3`), the ship's power block (`block`) with its stand (`stand`),
the crate of 1 SCU and the multitool in a gloved hand.

Same frame and part kit as make_models.py (metres, y up); a terminal looks to
+z, the multitool to -z. Contact shade is traced here, corner by corner, and
kept in the vertex colours, so a thing sits in its own shadow under any lamp.
The page swaps the materials `accent` and `lamp`.
"""
import math
import os
import random
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
import make_models as mm  # noqa: E402
from make_models import TAU, start  # noqa: E402

mm.MATS.update({
    'accent': (0xE8752A, 0.5, 0.0), 'lamp': (0xDFF1FF, 0.5, 0.0), 'pale': (0xD3D8DC, 0.5, 0.06), 'steel': (0x8E969E, 0.36, 0.55),
    'key': (0xAEB6BD, 0.55, 0.05), 'rubber': (0x1D2024, 0.85, 0.0), 'mat': (0x24443F, 0.8, 0.0), 'brass': (0xA88C6A, 0.4, 0.6),
    'yellow': (0xF2C230, 0.5, 0.05), 'blue': (0x2C5B78, 0.5, 0.05),
})


class Part(mm.Part):
    """Small edges get one cut, large ones two: the eye is half a metre away, not at the bolt."""

    def add(self, verts, faces, mat, bevel=0.0, seg=2, *a, **kw):
        return super().add(verts, faces, mat, bevel, 1 if bevel < .0075 else seg, *a, **kw)


def dirs(n=72):
    """Even directions over the upper half, denser toward the pole."""
    out = []
    for i in range(n):
        u = (i + .5) / n
        a = i * 2.399963
        r = math.sqrt(u)
        out.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - u)))
    return out


def shade(objs, reach=.45, floor=None, cut=.16, deep=.22, with_=()):
    """Cut long faces, trace the open sky of every corner, write it as vertex colour."""
    for o in objs:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        for ax in range(3):
            lo = min(v.co[ax] for v in bm.verts)
            hi = max(v.co[ax] for v in bm.verts)
            n = int((hi - lo) / cut)
            for i in range(1, n + 1):
                co = Vector((0, 0, 0))
                co[ax] = lo + (hi - lo) * i / (n + 1)
                no = Vector((0, 0, 0))
                no[ax] = 1
                long_ = [f for f in bm.faces if max(v.co[ax] for v in f.verts) - min(v.co[ax] for v in f.verts) > cut * 1.3]
                geo = list({g for f in long_ for g in (*f.verts, *f.edges, f)})
                if geo:
                    bmesh.ops.bisect_plane(bm, geom=geo, plane_co=co, plane_no=no, dist=1e-5)
        bm.to_mesh(o.data)
        bm.free()
    vs, fs = [], []
    for o in [*objs, *with_]:
        k = len(vs)
        vs += [o.matrix_world @ v.co for v in o.data.vertices]
        fs += [[k + i for i in p.vertices] for p in o.data.polygons]
    if floor is not None:
        k = len(vs)
        vs += [Vector((x, y, floor)) for x, y in ((-9, -9), (9, -9), (9, 9), (-9, 9))]
        fs.append([k, k + 1, k + 2, k + 3])
    tree = BVHTree.FromPolygons(vs, fs)
    D = dirs()
    for o in objs:
        me = o.data
        col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
        me.color_attributes.active_color = col
        seen = {}
        mw = o.matrix_world
        glows = {i for i, m in enumerate(me.materials) if m.name in ('accent', 'lamp', 'lens')}
        for p in me.polygons:
            for li in p.loop_indices:
                if p.material_index in glows:
                    col.data[li].color = (1, 1, 1, 1)
                    continue
                n = Vector(me.corner_normals[li].vector)
                vi = me.loops[li].vertex_index
                key = (vi, round(n.x, 1), round(n.y, 1), round(n.z, 1))
                a = seen.get(key)
                if a is None:
                    # Start a little inside the face, so a corner is not lost in its neighbour.
                    at = mw @ (me.vertices[vi].co.lerp(p.center, .04)) + n * .0015
                    t = n.cross(Vector((0, 0, 1)) if abs(n.z) < .9 else Vector((1, 0, 0))).normalized()
                    b = n.cross(t)
                    s = 0
                    for x, y, z in D:
                        hit = tree.ray_cast(at, t * x + b * y + n * z, reach)
                        s += 1 if hit[0] is None else (hit[3] / reach) ** .7
                    a = seen[key] = deep + (1 - deep) * (s / len(D)) ** 1.25
                col.data[li].color = (a, a, a, 1)


def screws(p, pts, z, r=.008, mat='steel'):
    for x, y in pts:
        p.tube((x, y, z - .004), (x, y, z + .003), r, r * .8, mat, 10)


def louvres(p, x0, x1, y0, n, step, z, mat='dark', tilt=32):
    for i in range(n):
        p.box(((x0 + x1) / 2, y0 + i * step, z), (x1 - x0, step * .62, .012), mat, .002, rot=(tilt, 0, 0))


# ------------------------------------------------------------------ the terminal
def kiosk(name, back, front, wall):
    """A post of the working city: a base, a cabinet, two side posts, a hood with a lamp."""
    p = Part(name)
    d = front - back
    m = (front + back) / 2
    H = 2.2
    # The base, bolted to the floor.
    p.box((0, .035, m), (1.10, .07, d), 'dark', .012)
    p.box((0, .095, m - .01), (1.0, .06, d - .06), 'graphite', .012, top=(.97, .94))
    if not wall:
        for sx in (-1, 1):
            for z in (back + .05, front - .05):
                p.tube((sx * .49, .07, z), (sx * .49, .09, z), .02, .018, 'steel', 6, .003)
    # Side posts: the profile leans back over the screen, then forward into the hood.
    for sx in (-1, 1):
        prof = [(back + .01, .07), (front - .015, .07), (front, .11), (front, .94), (front - (.03 if wall else .09), 1.06), (front - (.03 if wall else .09), 1.72), (front, 1.9), (front, H - .02), (front - .03, H), (back + .01, H)]
        p.side(prof, .085, 'pale', .010, x=sx * .5)
        p.box((sx * .5, 1.98, front + .001), (.05, .09, .006), 'dark', .002)
        # The light line let into each post.
        p.box((sx * .5, .52, front + .001), (.030, .70, .006), 'dark', .002)
        p.box((sx * .5, .52, front + .004), (.014, .66, .006), 'accent', 0)
        # Conduits down the outer side.
        if not wall:
            for i, z in enumerate((back + .10, back + .155)):
                p.tube((sx * .556, .09, z), (sx * .556, 2.02, z), .014 - i * .003, .014 - i * .003, 'dark' if i else 'steel', 10)
            for y in (.5, 1.2, 1.9):
                p.box((sx * .553, y, back + .127), (.03, .03, .12), 'dark', .004)
    # The cabinet below the screen: a door, a vent, a plate, a kick line.
    f = front - .05
    p.box((0, .53, (back + f) / 2), (.915, .82, f - back), 'graphite', .008)
    p.box((-.13, .56, f + .006), (.60, .66, .016), 'pale', .007)
    p.box((-.13, .56, f + .015), (.52, .58, .004), 'pale', .006)
    screws(p, [(-.40, .26), (.14, .26), (-.40, .86), (.14, .86)], f + .016)
    p.box((.105, .56, f + .020), (.022, .15, .018), 'dark', .006)
    p.box((-.13, .315, f + .018), (.46, .035, .004), 'accent', 0)
    p.box((.32, .70, f + .004), (.21, .34, .014), 'dark', .005)
    louvres(p, .235, .405, .575, 9, .032, f + .013, 'graphite')
    p.box((.32, .37, f + .004), (.21, .24, .014), 'dark', .005)
    for i, mat in enumerate(('yellow', 'steel', 'steel')):
        p.tube((.26 + i * .06, .42, f + .008), (.26 + i * .06, .42, f + .026), .016, .014, mat, 14, .002)
    p.box((.32, .32, f + .012), (.15, .05, .008), 'key', .003)
    # The spine behind the screen: a pressed panel, ribs, cooling slots.
    u = front - (.10 if wall else .17)
    p.box((0, 1.56, (back + u) / 2), (.915, 1.26, u - back), 'graphite', .008)
    p.box((0, 1.70, u + .005), (.80, .56, .014), 'dark', .008)
    for i in range(9):
        p.box((-.32 + i * .08, 1.80, u + .015), (.035, .28, .014), 'graphite', .004)
    p.box((0, 1.565, u + .014), (.62, .012, .006), 'accent', 0)
    screws(p, [(-.42, 1.02), (.42, 1.02), (-.42, 2.06), (.42, 2.06)], u + .004)
    # The hood: a visor with a lamp let into its underside, brackets for the sign over it.
    z1 = front + (.28 if wall else .26)
    p.side([(back + .02, 2.10), (front - .02, 2.06), (z1, 2.125), (z1 + .012, 2.145), (z1, 2.175), (front, 2.235), (back + .02, 2.235)], 1.10, 'pale', .010)
    p.side([(front - .01, 2.085), (z1 - .03, 2.128), (z1 - .03, 2.10), (front - .01, 2.045)], .94, 'dark', .003)
    p.side([(front + .03, 2.052), (z1 - .07, 2.092), (z1 - .07, 2.100), (front + .03, 2.060)], .84, 'lamp', 0)
    p.box((0, 2.150, z1 + .006), (.70, .014, .012), 'accent', 0)
    for sx in (-1, 1):
        p.box((sx * .36, 2.33, front - .055), (.05, .22, .05), 'dark', .006)
        p.box((sx * .36, 2.245, front - .055), (.13, .025, .12), 'dark', .005)
        p.tube((sx * .24, 2.22, front - .07), (sx * .24, 2.36, front - .07), .012, .012, 'rubber', 8)
    o = p.done()
    return o


def head(name, wall):
    """The screen's housing: a deep bezel, a shelf of keys, a reader, a seat for the palm. The screen is 0.60 x 0.375 at z .032."""
    p = Part(name)
    p.box((0, -.01, -.035), (.76, .50, .085), 'dark', .018)
    for sx in (-1, 1):
        p.box((sx * .342, 0, .018), (.072, .47, .062), 'graphite', .010)
        p.box((sx * .342, .10, .051), (.030, .10, .006), 'dark', .002)
    p.box((0, .219, .018), (.756, .052, .062), 'graphite', .010)
    p.box((0, -.214, .018), (.756, .046, .062), 'graphite', .010)
    p.box((0, -.213, .050), (.56, .010, .005), 'accent', 0)
    p.tube((.33, .219, .046), (.33, .219, .054), .009, .008, 'lens', 14, .001)
    p.tube((0, .219, .046), (0, .219, .053), .007, .006, 'dark', 14, .001)
    # The shelf.
    y, z = -.300, (.050 if wall else .058)
    r = 28
    c, s = math.cos(math.radians(r)), math.sin(math.radians(r))
    at = lambda x, u, h: (x, y - u * s + h * c, z + u * c + h * s)
    p.box((0, y - .012, z), (.70, .034, .175), 'graphite', .010, rot=(r, 0, 0))
    p.box((0, y + .035, .0), (.70, .10, .07), 'graphite', .010)
    p.box(at(-.105, 0, .008), (.42, .008, .135), 'dark', .003, rot=(r, 0, 0))
    for j in range(3):
        for i in range(8):
            p.box(at(-.29 + i * .053, -.043 + j * .043, .016), (.044, .012, .034), 'key', .004, rot=(r, 0, 0))
    p.box(at(.055 + .035, 0, .016), (.030, .013, .120), 'accent', .003, rot=(r, 0, 0))
    # The palm's seat and the card's slot.
    p.box(at(.235, -.004, .009), (.165, .010, .135), 'dark', .008, rot=(r, 0, 0))
    p.box(at(.235, -.004, .013), (.115, .006, .092), 'lens', .004, rot=(r, 0, 0))
    p.box((-.22, -.232, .062), (.14, .012, .040), 'dark', .003)
    # The neck to the post behind.
    if wall:
        p.box((0, -.02, -.10), (.44, .34, .08), 'dark', .012)
    else:
        p.box((0, -.06, -.16), (.30, .26, .22), 'graphite', .014)
        for sx in (-1, 1):
            p.tube((sx * .155, -.06, -.13), (sx * .175, -.06, -.13), .055, .050, 'steel', 20, .004)
            p.tube((sx * .175, -.06, -.13), (sx * .180, -.06, -.13), .028, .024, 'dark', 6, .002)
        p.tube((-.08, -.20, -.10), (-.08, -.36, -.22), .016, .016, 'rubber', 10)
        p.tube((.06, -.20, -.10), (.06, -.36, -.22), .012, .012, 'accent', 10)
    return p.done()


# ------------------------------------------------------------------ the workbench
def bench():
    """1.3 x 0.7 m, its top at .925: the page's cradle and the holder's arm keep their places."""
    p = Part('bench')
    p.box((0, .895, 0), (1.34, .045, .72), 'pale', .008)
    p.box((0, .868, 0), (1.30, .03, .68), 'dark', .004)
    p.box((0, .897, .364), (1.30, .022, .010), 'accent', .002)
    p.box((-.02, .9205, .03), (.74, .007, .50), 'mat', .003)
    for i in range(8):
        p.box((-.34 + i * .092, .9245, .03), (.0025, .001, .46), 'key', 0)
    for i in range(6):
        p.box((-.02, .9245, -.17 + i * .08), (.68, .001, .0025), 'key', 0)
    # The frame, feet, a shelf below.
    for sx in (-1, 1):
        for z in (-.30, .30):
            p.box((sx * .60, .45, z), (.065, .83, .065), 'graphite', .008)
            p.tube((sx * .60, 0, z), (sx * .60, .045, z), .045, .032, 'steel', 16, .004)
        p.box((sx * .60, .20, 0), (.05, .05, .56), 'graphite', .006)
    p.box((0, .80, -.30), (1.16, .08, .04), 'graphite', .006)
    p.box((-.29, .20, 0), (.56, .025, .56), 'dark', .004)
    # Drawers on the right.
    p.box((.30, .47, .0), (.54, .74, .60), 'graphite', .010)
    y = .84
    for h in (.10, .10, .14, .18, .16):
        y -= h
        p.box((.30, y + h / 2, .304), (.50, h - .012, .018), 'pale', .006)
        p.box((.30, y + h - .026, .318), (.40, .016, .016), 'dark', .005)
        p.box((.12, y + h / 2 - .012, .3135), (.08, .026, .004), 'accent' if h == .14 else 'key', .001)
    # On the shelf: a case, a coil of hose, two canisters.
    p.box((-.40, .30, .06), (.30, .17, .38), 'blue', .018)
    p.box((-.40, .30, .06), (.306, .02, .386), 'dark', .004)
    for x in (-.48, -.32):
        p.box((x, .305, .256), (.035, .06, .014), 'steel', .004)
    for z, m in ((-.12, 'yellow'), (.10, 'steel')):
        p.tube((-.14, .213, z), (-.14, .43, z), .07, .07, m, 20, .012)
        p.tube((-.14, .43, z), (-.14, .475, z), .03, .022, 'dark', 14, .004)
    # The cradle's rails with soft jaws.
    for sx in (-1, 1):
        p.box((sx * .18, .945, 0), (.045, .040, .42), 'graphite', .005)
        p.box((sx * .18, .969, 0), (.035, .010, .38), 'rubber', .002)
        for z in (-.18, .18):
            p.tube((sx * .18, .945, z), (sx * (.18 + .035), .945, z), .012, .010, 'steel', 6, .002)
    # The back board: a frame, slots, tools on hooks, a rail of drawers, sockets.
    bz = -.355
    p.box((0, 1.36, bz), (1.30, .84, .025), 'graphite', .006)
    for i in range(9):
        p.box((-.10, 1.12 + i * .072, bz + .014), (.96, .010, .004), 'dark', 0)
    for sx in (-1, 1):
        p.box((sx * .64, 1.36, bz), (.045, .90, .05), 'pale', .006)
    p.box((0, 1.79, bz), (1.325, .045, .05), 'pale', .006)
    for i, (x, h) in enumerate(((-.46, .24), (-.405, .21), (-.35, .18), (-.295, .155))):   # spanners
        zt = bz + .026
        p.box((x, 1.50 - h / 2 + .1, zt), (.016, h, .007), 'steel', .003)
        p.tube((x, 1.60, zt - .004), (x, 1.60, zt + .004), .021 - i * .002, .021 - i * .002, 'steel', 14, .001)
        p.tube((x, 1.60 - h, zt - .004), (x, 1.60 - h, zt + .004), .018 - i * .002, .018 - i * .002, 'steel', 6, .001)
    for i, m in enumerate(('accent', 'accent', 'yellow', 'blue')):                          # drivers
        x = -.21 + i * .05
        p.tube((x, 1.60, bz + .035), (x, 1.51, bz + .035), .013, .015, m, 12, .003)
        p.tube((x, 1.51, bz + .035), (x, 1.40 + i * .012, bz + .035), .0045, .0045, 'steel', 8)
    p.box((-.115, 1.555, bz + .02), (.24, .014, .028), 'dark', .003)
    p.side([(bz + .015, 1.63), (bz + .055, 1.63), (bz + .055, 1.57), (bz + .035, 1.555), (bz + .035, 1.45), (bz + .015, 1.45)], .035, 'yellow', .004, x=.10)
    p.box((.10, 1.60, bz + .075), (.03, .045, .05), 'dark', .004)
    for x, m in ((-.44, 'blue'), (-.32, 'pale'), (-.20, 'pale'), (-.08, 'accent'), (.04, 'pale')):   # bins
        p.side([(bz + .012, 1.10), (bz + .13, 1.10), (bz + .15, 1.155), (bz + .012, 1.20)], .105, m, .006, x=x)
        p.box((x, 1.182, bz + .068), (.088, .006, .085), 'dark', 0)
    p.box((.27, 1.16, bz + .03), (.20, .10, .05), 'dark', .008)
    for i in range(3):
        p.tube((.21 + i * .06, 1.16, bz + .050), (.21 + i * .06, 1.16, bz + .062), .020, .019, 'pale', 14, .002)
        p.tube((.21 + i * .06, 1.16, bz + .060), (.21 + i * .06, 1.16, bz + .064), .012, .012, 'dark', 12)
    # A vice at the left corner, a meter with its lead, a mug of drill bits.
    p.box((-.53, .945, .20), (.12, .05, .16), 'blue', .008)
    p.box((-.53, 1.005, .155), (.13, .075, .045), 'blue', .008)
    p.box((-.53, 1.005, .245), (.13, .075, .040), 'blue', .008)
    p.box((-.53, 1.030, .20), (.11, .030, .05), 'dark', .003)
    p.tube((-.53, .985, .26), (-.53, .985, .345), .013, .013, 'steel', 12, .002)
    p.tube((-.60, .985, .335), (-.46, .985, .335), .006, .006, 'steel', 8)
    p.box((.36, .955, .16), (.13, .035, .20), 'yellow', .010, rot=(0, -14, 0))
    p.box((.367, .975, .125), (.095, .004, .075), 'lens', .002, rot=(0, -14, 0))
    p.tube((.355, .972, .205), (.355, .982, .205), .024, .022, 'dark', 16, .002)
    p.tube((-.55, .918, -.22), (-.55, 1.01, -.22), .036, .038, 'pale', 18, .004)
    for i in range(6):
        a = i * 1.05
        p.tube((-.55 + math.cos(a) * .015, .95, -.22 + math.sin(a) * .015), (-.55 + math.cos(a) * .028, 1.06 + .008 * (i % 3), -.22 + math.sin(a) * .028), .0045, .003, 'steel' if i % 2 else 'brass', 8)
    # The holder's column; the work lamp on its boom.
    p.box((.50, .96, -.30), (.17, .08, .13), 'dark', .010)
    p.box((.50, 1.27, -.30), (.085, .60, .085), 'graphite', .010)
    p.box((.50, 1.27, -.256), (.030, .52, .006), 'accent', .001)
    p.tube((.50, 1.545, -.30), (.50, 1.575, -.30), .062, .058, 'steel', 24, .004)
    p.tube((-.55, 1.78, -.33), (-.55, 2.06, -.31), .018, .018, 'graphite', 12)
    p.ball((-.55, 2.07, -.31), (.028, .028, .028), 'steel', 14, 8)
    p.tube((-.55, 2.07, -.31), (-.32, 2.11, .03), .014, .014, 'graphite', 12)
    p.ball((-.32, 2.11, .03), (.024, .024, .024), 'steel', 14, 8)
    p.side([(-.06, 2.045), (.16, 2.045), (.175, 2.055), (.15, 2.09), (-.05, 2.09), (-.075, 2.055)], .54, 'graphite', .008, x=-.30)
    p.box((-.30, 2.041, .05), (.48, .008, .16), 'lamp', 0)
    objs = [p.done()]
    a = Part('arm', (.5, 1.6, -.3))
    a.tube((.5, 1.572, -.3), (.5, 1.640, -.3), .056, .054, 'graphite', 24, .006)
    a.box((.29, 1.605, -.3), (.36, .052, .058), 'pale', .012)
    a.box((.29, 1.605, -.268), (.26, .020, .006), 'accent', .001)
    a.tube((.40, 1.64, -.315), (.14, 1.64, -.315), .010, .010, 'rubber', 8)
    objs.append(a.done())
    e = Part('elbow', (.08, 1.6, -.3))
    e.tube((.08, 1.565, -.3), (.08, 1.645, -.3), .046, .044, 'steel', 24, .005)
    e.box((.062, 1.60, -.15), (.046, .046, .26), 'pale', .010)
    e.tube((.04, 1.565, 0), (.04, 1.635, 0), .036, .034, 'graphite', 20, .004)
    e.tube((.04, 1.70, 0), (.04, 1.63, 0), .012, .020, 'steel', 14)
    objs.append(e.done())
    g = Part('grip', (.04, 1.52, 0))
    g.tube((.04, 1.60, 0), (.04, 1.515, 0), .014, .014, 'steel', 12)
    g.box((.04, 1.505, 0), (.17, .036, .070), 'graphite', .008)
    g.tube((.04, 1.500, .036), (.04, 1.500, .041), .010, .009, 'lens', 14)
    for sx in (-1, 1):
        g.side([(-.034, 1.49), (.034, 1.49), (.034, 1.44), (.022, 1.395), (-.022, 1.395), (-.034, 1.44)], .016, 'pale', .004, x=.04 + sx * .066)
        g.box((.04 + sx * .055, 1.415, 0), (.008, .035, .036), 'rubber', .002)
    objs.append(g.done())
    return objs


# ------------------------------------------------------------------ the crate
def crate():
    """1 SCU: 1.21 m with its corners; four label plates at .588 for the page's print."""
    p = Part('crate')
    h = .605
    p.box((0, 0, 0), (1.12, 1.12, 1.12), 'pale', .012)
    c, e = h - .055, .105
    for a in (-1, 1):
        for b in (-1, 1):
            p.box((a * c, b * c, 0), (e, e, 1.0), 'graphite', .016)
            p.box((0, a * c, b * c), (1.0, e, e), 'graphite', .016)
            p.box((a * c, 0, b * c), (e, 1.0, e), 'graphite', .016)
            for d in (-1, 1):
                p.box((a * (h - .075), b * (h - .075), d * (h - .075)), (.15, .15, .15), 'dark', .018)
                p.tube((a * (h - .02), b * (h - .078), d * (h - .078)), (a * (h + .0005), b * (h - .078), d * (h - .078)), .030, .034, 'rubber', 14)
                p.tube((a * (h - .078), b * (h - .078), d * (h - .02)), (a * (h - .078), b * (h - .078), d * (h + .0005)), .030, .034, 'rubber', 14)
    for q in range(4):
        t = q * TAU / 4
        cs, sn = round(math.cos(t)), round(math.sin(t))
        w = lambda x, y, z: (x * cs + z * sn, y, -x * sn + z * cs)
        r = (0, q * 90, 0)
        # The label's plate, straps over and under it, two latches, a sunken handle.
        p.box(w(0, .03, .570), (.80, .66, .034), 'pale', .010, rot=r)
        for sx in (-1, 1):
            p.box(w(sx * .465, 0, .568), (.055, 1.0, .040), 'graphite', .008, rot=r)
            p.box(w(sx * .465, .30, .596), (.075, .15, .022), 'steel', .006, rot=r)
            p.box(w(sx * .465, .245, .604), (.050, .040, .014), 'accent', .003, rot=r)
        p.box(w(0, .432, .566), (.80, .072, .030), 'accent', .006, rot=r)
        p.box(w(0, -.405, .566), (.34, .10, .030), 'dark', .010, rot=r)
        p.box(w(0, -.385, .586), (.24, .022, .022), 'steel', .008, rot=r)
        for sx in (-1, 1):
            for i in range(3):
                p.box(w(sx * (.235 + i * .06), -.405, .566), (.030, .09, .024), 'dark', .004, rot=r)
    # The lid: a sunk panel with ribs and a seal; runners below.
    p.box((0, .562, 0), (.94, .020, .94), 'pale', .008)
    for i in range(5):
        p.box((-.32 + i * .16, .574, 0), (.045, .016, .80), 'pale', .006)
    p.box((0, .5745, .41), (.30, .012, .06), 'accent', .003)
    for x in (-.30, .30):
        p.box((x, -.575, 0), (.14, .055, .98), 'dark', .010)
    return p.done()


# ------------------------------------------------------------------ what the bench makes
def power():
    """The power block in its four steps, lying in the cradle: x .50, y -.02….27, z .30."""
    a = Part('power_0')
    a.box((0, -.004, 0), (.44, .022, .25), 'graphite', .005)
    for i in range(4):
        for j in (-1, 1):
            x, z = -.156 + i * .104, j * .058
            a.tube((x, .008, z), (x, .150, z), .044, .044, 'blue' if (i + (j > 0)) % 2 else 'steel', 28, .004)
            a.tube((x, .060, z), (x, .074, z), .0452, .0452, 'pale', 28)
            a.tube((x, .150, z), (x, .160, z), .024, .021, 'brass', 18, .002)
    for j in (-1, 1):
        a.box((0, .163, j * .058), (.37, .006, .022), 'brass', .002)
        for i in range(4):
            a.tube((-.156 + i * .104, .165, j * .058), (-.156 + i * .104, .172, j * .058), .009, .008, 'steel', 6, .001)
        a.box((0, .070, j * .108), (.43, .024, .010), 'rubber', .003)
    for x in (-.12, .0, .12):
        a.tube((x, .163, -.05), (x, .163, .05), .005, .005, 'accent', 8)
    b = Part('power_1')
    b.box((0, -.018, 0), (.50, .014, .30), 'graphite', .004)
    for s in (-1, 1):
        b.box((s * .240, .125, 0), (.018, .275, .296), 'pale', .006)
        for i in range(7):
            b.box((s * .2525, .125, -.105 + i * .035), (.008, .20, .012), 'graphite', .002)
        b.box((s * .238, .125, .142), (.024, .285, .018), 'graphite', .004)
    b.box((0, .125, -.141), (.48, .275, .016), 'pale', .006)
    b.box((0, .205, -.150), (.48, .045, .008), 'yellow', .002)
    b.box((0, .020, .142), (.46, .060, .014), 'pale', .004)
    for x in (-.16, 0, .16):
        b.box((x, .075, -.150), (.09, .10, .006), 'graphite', .003)
    c = Part('power_2')
    c.box((0, .186, 0), (.42, .012, .23), 'mat', .002)
    c.box((-.10, .208, 0), (.13, .034, .13), 'dark', .004)
    for i in range(8):
        c.box((-.10, .234, -.056 + i * .016), (.12, .024, .004), 'steel', .001)
    for x, z, w, d in ((.05, -.06, .05, .05), (.05, .03, .05, .04), (.13, -.05, .06, .07)):
        c.box((x, .197, z), (w, .012, d), 'graphite', .002)
    for i in range(5):
        c.tube((.10 + i * .02, .192, .065), (.10 + i * .02, .216, .065), .007, .007, 'brass' if i % 2 else 'blue', 12, .001)
    c.box((.05, .205, .092), (.10, .024, .028), 'accent', .003)
    c.box((.165, .200, .092), (.030, .012, .018), 'lens', .002)
    d = Part('power_3')
    for s in (-1, 1):
        d.box((0, .268, s * .128), (.50, .014, .044), 'pale', .004)
        d.box((s * .228, .268, 0), (.044, .014, .214), 'pale', .004)
        for x in (-.228, 0, .228):
            d.tube((x, .272, s * .128), (x, .286, s * .128), .013, .012, 'steel', 6, .0015)
    d.box((0, .270, 0), (.41, .008, .21), 'graphite', .003)
    for i in range(9):
        d.box((-.16 + i * .04, .276, 0), (.014, .008, .17), 'dark', .002)
    return [a, b, c, d]


def drive():
    """The drive in its four steps: a machine on its side, the axle along x."""
    ring = lambda r, t: (r * math.cos(t), r * math.sin(t))
    a = Part('drive_0')
    a.tube((-.23, .07, 0), (.23, .07, 0), .022, .022, 'steel', 24, .003)
    a.tube((-.13, .07, 0), (.13, .07, 0), .078, .078, 'graphite', 40, .003)
    for i in range(12):
        t = TAU * i / 12
        y, z = ring(.081, t)
        a.box((0, .07 + y, z), (.24, .010, .026), 'steel' if i % 2 else 'accent', .003, rot=(-math.degrees(t) + 90, 0, 0))
    for x in (-.145, .145):
        a.tube((x - .008, .07, 0), (x + .008, .07, 0), .056, .056, 'brass', 32, .002)
    b = Part('drive_1')
    for s in (-1, 1):
        for i in range(9):
            t = math.pi * (1.0 + i / 8)
            y, z = ring(.150, t)
            b.box((s * .155, .07 + y, z), (.030, .030, .062), 'pale', .004, rot=(-math.degrees(t) + 90, 0, 0))
        b.box((s * .11, -.105, 0), (.06, .030, .30), 'graphite', .005)
        for z in (-.12, .12):
            b.tube((s * .11, -.092, z), (s * .11, -.080, z), .012, .011, 'steel', 6, .001)
    for i in range(11):
        t = math.pi * (1.0 + i / 10)
        y, z = ring(.146, t)
        b.box((0, .07 + y, z), (.29, .012, .046), 'pale' if i % 5 else 'yellow', .003, rot=(-math.degrees(t) + 90, 0, 0))
        y, z = ring(.160, t)
        b.box((0, .07 + y, z), (.27, .018, .008), 'graphite', .002, rot=(-math.degrees(t) + 90, 0, 0))
    c = Part('drive_2')
    for i in range(18):
        t = TAU * i / 18
        y, z = ring(.115, t)
        for s in (-1, 1):
            c.ball((s * .125, .07 + y, z), (.022, .017, .017), 'brass', 12, 8)
        c.tube((-.125, .07 + y, z), (.125, .07 + y, z), .012, .012, 'brass', 10)
    for x in (-.06, .06):
        for i in range(24):
            y, z = ring(.129, TAU * i / 24)
            y1, z1 = ring(.129, TAU * (i + 1) / 24)
            c.tube((x, .07 + y, z), (x, .07 + y1, z1), .004, .004, 'rubber', 6)
    d = Part('drive_3')
    for s in (-1, 1):
        d.tube((s * .172, .07, 0), (s * .190, .07, 0), .160, .156, 'pale', 44, .004)
        d.tube((s * .188, .07, 0), (s * .206, .07, 0), .060, .050, 'graphite', 32, .003)
        for i in range(8):
            y, z = ring(.134, TAU * (i + .5) / 8)
            d.tube((s * .188, .07 + y, z), (s * .200, .07 + y, z), .012, .011, 'steel', 6, .001)
    d.box((0, .226, 0), (.31, .020, .10), 'graphite', .004)
    d.box((0, .240, 0), (.16, .014, .06), 'accent', .003)
    return [a, b, c, d]


def block():
    """The ship's power block, .30 × .40 × .50, its face to +x; the stand it is put on."""
    p = Part('block')
    p.box((-.01, 0, 0), (.27, .39, .49), 'graphite', .012)
    p.box((.128, 0, 0), (.022, .37, .46), 'pale', .008)
    p.box((.135, .125, 0), (.018, .055, .47), 'yellow', .003)
    p.box((.134, -.02, -.10), (.018, .13, .18), 'graphite', .005)
    for i in range(5):
        p.box((.142, -.065 + i * .022, -.10), (.008, .010, .16), 'dark', .002)
    for z in (.03, .19):
        p.box((.155, -.02, z), (.034, .022, .022), 'steel', .004)
    p.box((.170, -.02, .11), (.016, .030, .19), 'accent', .005)
    p.box((.140, -.125, .18), (.010, .034, .05), 'lens', .003)
    p.box((.140, -.125, .06), (.008, .026, .12), 'dark', .002)
    for z in (-.21, .21):
        for y in (-.16, .07):
            p.tube((.136, y, z), (.146, y, z), .011, .010, 'steel', 6, .001)
    for i in range(9):
        p.box((-.02, .200, -.20 + i * .05), (.20, .012, .016), 'dark', .002)
    for z in (-.12, .12):
        p.tube((-.14, 0, z), (-.165, 0, z), .034, .030, 'brass', 24, .002)
    s = Part('stand')
    for z in (-.40, .40):
        s.box((0, .87, z), (.60, .030, .58), 'graphite', .006)
        s.box((0, .888, z), (.52, .012, .50), 'mat', .003)
        for q in (-1, 1):
            s.box((q * .29, .905, z), (.022, .060, .56), 'pale', .005)
            s.box((0, .895, z + q * .275), (.56, .036, .020), 'accent' if q > 0 else 'pale', .004)
    for x in (-.27, .27):
        for z in (-.72, .72):
            s.box((x, .43, z), (.045, .86, .045), 'graphite', .006)
            s.tube((x, .0, z), (x, .024, z), .046, .040, 'rubber', 20, .004)
        s.box((x, .22, 0), (.030, .030, 1.42), 'steel', .005)
        s.box((x, .80, 0), (.035, .06, 1.46), 'pale', .005)
    for z in (-.72, 0, .72):
        s.box((0, .22, z), (.52, .030, .030), 'steel', .005)
    s.box((0, .245, 0), (.50, .012, 1.36), 'dark', .003)
    s.box((-.05, .34, .42), (.34, .18, .30), 'pale', .010)
    s.box((-.05, .345, .574), (.28, .035, .012), 'accent', .003)
    return [p, s]


# ------------------------------------------------------------------ the multitool
def tool():
    """The multitool in the right hand; -z forward, the origin in the middle of its body."""
    p = Part('tool')
    # A frame with the grip, two shells over it, the screen toward the eye.
    p.side([(.120, -.020), (.125, .016), (.095, .030), (-.105, .030), (-.125, .018), (-.125, -.020), (-.030, -.032), (.060, -.032)], .046, 'graphite', .006)
    p.side([(.112, .008), (.092, .036), (-.055, .040), (-.092, .026), (-.092, .002)], .060, 'pale', .009)
    p.side([(-.010, -.040), (.052, -.040), (.056, -.026), (-.040, -.026)], .040, 'dark', .003)
    for sx in (-1, 1):
        p.box((sx * .0302, .016, .020), (.003, .010, .095), 'accent', .001)
        for i in range(4):
            p.box((sx * .0300, .014, -.045 - i * .011), (.003, .016, .005), 'dark', .0008, rot=(20, 0, 0))
        p.tube((sx * .023, -.012, .090), (sx * .0265, -.012, .090), .0075, .0065, 'steel', 6, .001)
        p.tube((sx * .023, -.012, -.105), (sx * .0265, -.012, -.105), .0065, .0055, 'steel', 6, .001)
    p.side([(.004, -.028), (.052, -.028), (.084, -.128), (.076, -.142), (.036, -.142), (.026, -.128)], .034, 'graphite', .008, w2=.038)
    p.box((0, -.146, .056), (.040, .012, .048), 'accent', .004, rot=(-18, 0, 0))
    p.side([(-.012, -.030), (-.004, -.056), (-.009, -.058), (-.021, -.030)], .011, 'accent', .001)
    p.side([(.024, -.074), (.024, -.069), (-.044, -.069), (-.060, -.030), (-.065, -.030), (-.050, -.074)], .012, 'graphite', .001)
    # The screen, tilted to the eye, with a hood.
    p.box((0, .046, .078), (.052, .012, .060), 'dark', .004, rot=(24, 0, 0))
    p.box((0, .0525, .080), (.042, .003, .046), 'lens', .001, rot=(24, 0, 0))
    p.box((0, .049, .000), (.022, .010, .070), 'dark', .003)
    # The emitter: a collar, a glowing coil between fins, three jaws round the lens.
    p.tube((0, .004, -.120), (0, .004, -.140), .030, .033, 'steel', 28, .002)
    p.tube((0, .004, -.138), (0, .004, -.176), .021, .021, 'lens', 24)
    for i in range(4):
        z = -.141 - i * .0095
        p.tube((0, .004, z), (0, .004, z - .0048), .030, .030, 'dark', 28, .001)
    p.tube((0, .004, -.176), (0, .004, -.190), .032, .027, 'pale', 28, .002)
    p.tube((0, .004, -.189), (0, .004, -.196), .0175, .0165, 'lens', 24)
    for i in range(3):
        a = TAU * i / 3 + TAU / 4
        c, s = math.cos(a), math.sin(a)
        p.tube((c * .029, .004 + s * .029, -.178), (c * .036, .004 + s * .036, -.206), .0065, .0055, 'graphite', 10)
        p.tube((c * .036, .004 + s * .036, -.205), (c * .024, .004 + s * .024, -.232), .0055, .0032, 'steel', 10)
    # A hose from the grip's heel to the wrist.
    pts = [(.004, -.146, .066), (.012, -.176, .084), (.030, -.186, .118), (.050, -.178, .150)]
    for a, b in zip(pts, pts[1:]):
        p.tube(a, b, .0055, .0055, 'rubber', 10)
        p.ball(b, (.0055, .0055, .0055), 'rubber', 10, 6)
    t = p.done()
    # The hand: the carbine's right hand, moved down this grip.
    h = Part('hand')
    y0, z0 = -.026, .012
    L = lambda pts: [((x, y + y0, z + z0), a, b) for (x, y, z), a, b in pts]
    h.limb(L([((.020, -.020, .040), .030, .026), ((.016, -.062, .056), .032, .030), ((.022, -.098, .082), .028, .027)]), 'glove', 14)
    for i, y in enumerate((-.044, -.066, -.088)):
        z = .008 + i * .010
        h.limb(L([((.030, y, z + .018), .0108, .0108), ((.022, y - .002, z - .012), .0108, .0108), ((-.006, y - .003, z - .018), .0102, .0102), ((-.026, y - .002, z + .002), .0092, .0092)]), 'glove', 8)
        h.box((.0365, y + y0, z + z0 + .012), (.007, .015, .022), 'dark', .003, rot=(0, 10, 0))
    h.limb(L([((.030, -.014, .028), .0105, .0105), ((.026, -.018, -.008), .010, .010), ((.010, -.022, -.026), .009, .009)]), 'glove', 8)
    h.limb(L([((-.004, -.014, .052), .012, .012), ((-.027, -.012, .030), .011, .011), ((-.029, -.014, .002), .010, .010)]), 'glove', 8)
    h.limb(L([((.024, -.105, .092), .034, .032), ((.034, -.128, .122), .036, .035)]), 'dark', 14)
    h.limb(L([((.032, -.122, .116), .040, .038), ((.075, -.205, .245), .052, .050), ((.120, -.285, .38), .062, .060)]), 'sleeve', 16)
    h.limb(L([((.060, -.177, .200), .0510, .0490), ((.066, -.189, .219), .0520, .0500)]), 'orange', 16)
    return [t, h.done()]


def main():
    random.seed(7)
    start()
    a = kiosk('kiosk', -.62, -.27, False)
    b = kiosk('kiosk_wall', -.50, -.045, True)
    c, d = head('head', False), head('head_wall', True)
    # Each is shaded alone; the heads know a slab where the post stands.
    shade([a], floor=0)
    shade([b], floor=0)
    shade([c], .3)
    shade([d], .3)
    w = bench()
    shade([w[0]], floor=0, with_=())
    shade(w[1:], .2)
    shade([crate()], .35, cut=.3)
    # A step is shaded with those before it: what lies in the shell is darker.
    for steps in (power(), drive()):
        done = [p.done() for p in steps]
        for i, o in enumerate(done):
            shade([o], .12, cut=.2, with_=done[:i])
    q, st = (p.done() for p in block())
    shade([q], .15, cut=.2)
    shade([st], .3, floor=0, cut=.3)
    shade(tool(), .09, cut=.2, deep=.3)
    # Vertex colours reach the file through the active colour attribute.
    path = os.path.join(mm.OUT, 'items.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=False, export_normals=True,
                              export_tangents=False, export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    for o in bpy.data.objects:
        print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), 'triangles')
    print('items.glb', os.path.getsize(path) // 1024, 'KB')


main()
