"""Samples of the look of the two ring lines (the city's exterior, step 1):
the hung platform, the platform on a beam, the way over the rift, the port's
station, «Ступени». They are for a choice: only dev/look.html shows them, the
game does not load them.

    blender --background --factory-startup --python apps/mvp/models/make_look.py -- NAME [grey|draft|final]

NAME: raft, barge, gate, fin, quay, steps; the second, dense look: train, spine,
port; the third, of rooms: rooms, leg, berth; the local lines: car, mono, fan,
isle, works, lift, ferry, pad. The rules each one rests on
(Г-1…Г-14) and the patterns (ПВ-060) are in docs/design/city-update/people-look.md.
Writes look-NAME_parts.bin, _parts.json, _light.webp and look_NAME.json.
"""
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
NAME, MODE = ARGS[0], (ARGS[1:] or ['draft'])[0]
# The tiles are laid at one density in every mode: a bigger map would stay empty, so the modes differ by samples only.
SIZE = (4096, 4096) if NAME in ('train', 'port', 'rooms', 'berth', 'isle', 'works') else (2048, 2048) if NAME in ('raft', 'barge', 'quay', 'steps', 'leg', 'car', 'ferry', 'pad') else (1024, 1024)
SAMPLES = {'grey': 32, 'draft': 160}.get(MODE, 700)


def finish(k, x, name, blocks=(), sky=(.30, .272, .24), sun=2.1):
    """The page's haze is bright: the bake's sky is that of a place in the open."""
    k.cull()
    k.pack(*SIZE)
    k.bake(blocks, samples=SAMPLES, sky=sky, sun=sun)
    k.write(HERE)
    x.write(name)


if __name__ == '__main__':
    import importlib
    importlib.import_module(f'look_{NAME}').make(finish, MODE)
