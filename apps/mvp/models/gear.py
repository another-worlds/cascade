"""What people wear and carry: helmets, coats, bags, boots, hoses, a work suit.

The rooms of the distribution centre (make_lockers.py, make_control.py) hang and
lay them where they need them. `k` is the room (hard.py), the numbers are metres.
"""


DOME = [(.006, .128), (.040, .126), (.072, .116), (.100, .094), (.121, .062), (.131, .026)]


def helmet(k, x, y, z, mat, turn=-1):
    """A hard hat on a shelf: a dome, a peak along x, a ridge over the crown."""
    k.tube((x, y, z), (x, y + .010, z), .142, mat, n=20)
    a, b = sorted((x + turn * .08, x + turn * .188))
    k.box((a, y, z - .078), (b, y + .011, z + .078), mat, .004)
    for (h0, r0), (h1, r1) in zip(DOME, DOME[1:]):
        k.tube((x, y + h0, z), (x, y + h1, z), r0, mat, n=20, r2=r1, caps=h1 > .13)
    crown = [(-.124, .050), (-.082, .108), (0, .135), (.082, .108), (.124, .050)]
    for (q0, h0), (q1, h1) in zip(crown, crown[1:]):
        k.bar((x + q0, y + h0, z), (x + q1, y + h1, z), .014, .030, mat, .003)


def hose(k, P, r, mat, m=9):
    """A soft line drawn by the points P (a Bezier curve)."""
    def at(t):
        q = P
        while len(q) > 1:
            q = [[a + (b - a) * t for a, b in zip(u, v)] for u, v in zip(q, q[1:])]
        return q[0]
    for i in range(m):
        k.tube(at(i / m), at((i + 1) / m), r, mat, n=8, caps=False)


def satchel(k, x, y, z, mat, s=1):
    """A bag on a hook at y: a flap to the side s of x, a strap."""
    k.box((x - .055, y - .60, z - .155), (x + .055, y - .34, z + .155), mat, .035)
    a, b = sorted((x + s * .040, x + s * .066))
    k.box((a, y - .485, z - .160), (b, y - .335, z + .160), 'dark', .010)
    a, b = sorted((x + s * .060, x + s * .074))
    k.box((a, y - .505, z - .022), (b, y - .455, z + .022), 'steel', .003)
    for q in (-.125, .125):
        k.tube((x, y - .36, z + q), (x, y - .01, z + q * .12), .011, 'dark', n=6, caps=False)


def duffel(k, x, y, z, mat, L=.40, r=.125):
    """A soft bag lying along z."""
    k.tube((x, y + r, z - L / 2), (x, y + r, z + L / 2), r, mat, n=18, caps=False)
    for s in (-1, 1):
        k.ball((x, y + r, z + s * L / 2), (r, r, .055), mat, 18)
        k.tube((x, y + r, z + s * .10 - .016), (x, y + r, z + s * .10 + .016), r + .006, 'dark', n=18)
    hose(k, [(x, y + 2 * r, z - .10), (x + .02, y + 2 * r + .11, z - .05), (x + .02, y + 2 * r + .11, z + .05), (x, y + 2 * r, z + .10)], .010, 'dark', 6)


def boots(k, x, z, y=0, turn=1, mat='dark'):
    """A pair on the floor, the toes along x."""
    for q in (-.075, .075):
        a, b = sorted((x - turn * .09, x + turn * .19))
        k.box((a, y, z + q - .05), (b, y + .10, z + q + .05), mat, .03)
        k.box((a - .004, y, z + q - .054), (b + .004, y + .025, z + q + .054), 'black', .006)
        k.tube((x - turn * .025, y + .08, z + q), (x - turn * .025, y + .30, z + q), .058, mat, n=10)


def coat(k, x, y, z, mat, trim='white2', L=.74):
    """A work coat on a hook at y, its shoulders along z."""
    k.tube((x, y, z), (x, y - .07, z), .008, 'steel', n=5, caps=False)
    k.tube((x, y - .10, z), (x, y - .04, z), .070, 'dark', n=10)
    k.box((x - .068, y - L, z - .205), (x + .068, y - .10, z + .205), mat, .05)
    for s in (-1, 1):
        k.obox((x, y - .125, z + s * .125), (.13, .10, .25), mat, rx=s * .36, cut=.045)
        k.tube((x, y - .16, z + s * .240), (x, y - L + .10, z + s * .275), .050, mat, n=8)
        k.tube((x, y - L + .10, z + s * .275), (x, y - L + .06, z + s * .277), .053, 'dark', n=8)
    for q in (.30, .44):
        k.box((x - .071, y - q - .024, z - .208), (x + .071, y - q + .024, z + .208), trim, 0)


def suit(k, P, body, trim, head='white2', visor='black', u=.95):
    """A work suit with its helmet, hung up empty. P(side, up, forward) gives a point; the feet hang at 0."""
    def at(x, y, q):
        return P(x * u, y * u, q * u)

    def box(x0, x1, y0, y1, q0, q1, mat, cut):
        k.box(at(x0, y0, q0), at(x1, y1, q1), mat, cut)
    for s in (-1, 1):
        box(s * .13 - .062, s * .13 + .062, 0, .11, -.10, .17, trim, .035)
        k.tube(at(s * .13, .08, 0), at(s * .125, .48, .01), .074 * u, body, n=18, r2=.084 * u)
        k.tube(at(s * .13, .10, 0), at(s * .13, .17, 0), .086 * u, trim, n=18)
        k.ball(at(s * .125, .50, .035), (.080 * u, .092 * u, .075 * u), trim, 20)
        k.tube(at(s * .125, .50, .01), at(s * .10, .88, 0), .086 * u, body, n=18, r2=.106 * u)
        k.ball(at(s * .250, 1.405, 0), (.100 * u, .092 * u, .100 * u), trim, 20)
        k.tube(at(s * .262, 1.40, 0), at(s * .312, 1.13, .01), .068 * u, body, n=18, r2=.060 * u)
        k.ball(at(s * .314, 1.115, .01), .068 * u, 'dark', 18)
        k.tube(at(s * .314, 1.11, .01), at(s * .292, .87, .06), .060 * u, body, n=18, r2=.052 * u)
        k.tube(at(s * .294, .90, .055), at(s * .291, .855, .065), .062 * u, trim, n=18)
        k.ball(at(s * .289, .795, .072), (.046 * u, .074 * u, .056 * u), 'dark', 16)
        # The hoses from the pack to the chest, a lamp on each side of the helmet.
        k.tube(at(s * .17, 1.46, -.04), at(s * .13, 1.32, .15), .017 * u, 'rubber', n=7)
        k.ball(at(s * .148, 1.70, .045), (.022 * u, .036 * u, .036 * u), trim, 8)
    k.ball(at(0, .92, 0), (.190 * u, .125 * u, .140 * u), body, 22)
    k.tube(at(0, .985, 0), at(0, 1.035, 0), .182 * u, 'dark', n=22)
    k.ball(at(0, 1.22, 0), (.226 * u, .275 * u, .160 * u), body, 22)
    box(-.135, .135, 1.14, 1.37, .10, .205, trim, .035)
    box(-.085, .02, 1.20, 1.31, .20, .211, 'black', .006)
    box(.045, .075, 1.26, 1.29, .20, .212, 'cyan', 0)
    box(.045, .075, 1.21, 1.24, .20, .212, 'amber', 0)
    box(-.17, .17, 1.02, 1.50, -.27, -.11, 'dark', .04)
    k.tube(at(0, 1.455, 0), at(0, 1.525, 0), .140 * u, 'steel', n=22)
    k.ball(at(0, 1.660, .0), (.150 * u, .168 * u, .165 * u), head, 24)
    k.ball(at(0, 1.665, .066), (.118 * u, .098 * u, .112 * u), visor, 24)
