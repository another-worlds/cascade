"""The way of variant A: 72 m of two hung rails, one over the other, and the
gate that holds them.

A gate is a needle's eye with cut corners on one blade: both ways run through
it, the blade goes down into the haze. Between two gates the rails hang on
steel ropes from the gates' masts, a light frame every 12 m. The page lays
these pieces one after another.
"""
import numpy as np

from city import City
from look_parts import PITCH, RAIL, SPAN, Extra, hanger, pylon, rail, stays


def make(finish, mode):
    k, x = City('look-gate', 92, []), Extra()
    k.signs = []
    H = SPAN / 2
    near = [(a, y, z) for a in np.arange(-33, 34, 11) for y, z in ((1.65, 3), (1.65, -3), (-PITCH + 1.65, 3), (-PITCH + 1.65, -3))]
    out = [(a, y, z) for a in (-110, -40, 0, 40, 110) for y in (-130, -30, 6, 34) for z in (-70, 70)] + [(a, y, 0) for a in (-60, 60) for y in (2, -10, 30)]
    k.room('rail', 6, sun=1, eyes=near + out, seen=6000)
    for y in (0, -PITCH):
        rail(k, -H, H, y)
    k.room('frames', 7, sun=1, eyes=near + out, seen=2600)
    for a in (-24, -12, 12, 24, 36):
        hanger(k, a)
    stays(k, 0, (12, 24, 36))
    stays(k, 0, (-12, -24, -36))
    k.room('gate', 4, sun=1, eyes=near + out, seen=9000)
    pylon(k, 0)
    finish(k, x, 'gate')
