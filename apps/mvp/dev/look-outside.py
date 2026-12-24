"""What one sees of a train from outside, in numbers: glass, words, things that repeat.

    blender --background --factory-startup --python apps/mvp/dev/look-outside.py -- [train rooms car ferry]

Alex on the second look (24.12): very bad from outside. The schemes answer what
made it so (transit.md, micro level): rows of equal parts, glass everywhere,
words on every plate. This program counts it on the side +z of a train:
  glass   windows and door panes in the outer wall, m2, and their share of the side
  words   words of letters one reads from outside; numbers are counted apart
  row     how many equal pieces of glass stand one after another without another between them
The same program goes over the second and the third look.
"""
import importlib
import json
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'models'))
import numpy as np  # noqa: E402

import city  # noqa: E402

# The side from the belly to the roof's edge, and how far from the middle its outer wall stands.
SIDE = {'train': (-2.6, 5.6, 4.6, 5.3), 'rooms': (-2.6, 5.6, 4.6, 5.3), 'car': (-1.1, 3.1, 1.6, 2.6), 'ferry': (-1.3, 2.95, 1.3, 2.9)}


def main(names):
    words, plain, now = [], city.City.word, [None]

    def word(self, w, t, y, h, text, *a, **o):
        p = w.p(t, y, 0)
        if w.D[2] < -.5 and p[2] > SIDE[now[0]][3]:
            words.append((round(float(p[0]), 1), round(float(p[1]), 1), text))
        return plain(self, w, t, y, h, text, *a, **o)
    city.City.word = word
    for name in names:
        words.clear()
        now[0] = name
        LOW, HIGH, WALL = SIDE[name][:3]

        def finish(k, x, called, **o):
            P = [q for q in x.d['panes'] + [q for r in x.d.get('own', {}).values() for q in r]]
            glass, seen = 0.0, []
            for q in P:
                q = np.array(q)
                n = np.cross(q[1] - q[0], q[3] - q[0])
                a = float(np.linalg.norm(n))
                # A pane of the side: it looks across the way and stands in the outer wall.
                if a < .05 or q[:, 2].mean() < WALL or abs(n[2]) / a < .5:
                    continue
                glass += float((q[:, 0].max() - q[:, 0].min()) * (q[:, 1].max() - q[:, 1].min()))
                seen.append((float(q[:, 0].mean()), float(q[:, 1].mean()), round(float(np.ptp(q[:, 0])), 1), round(float(np.ptp(q[:, 1])), 1)))
            ends = [p for q in P for p in q if p[2] > WALL]
            L = max(p[0] for p in ends) - min(p[0] for p in ends)
            row = 1
            for eye in (1.3, 4.3):
                # What a line at this height crosses; two leaves of one door count as one thing.
                line = sorted(s for s in seen if s[1] - s[3] / 2 < eye < s[1] + s[3] / 2)
                things = []
                for c, _, w, h in line:
                    if things and things[-1][1:] == (w, h) and c - w / 2 - things[-1][0] < .4:
                        things[-1] = (c + w / 2, w, h, 2)
                    else:
                        things.append((c + w / 2, w, h))
                n, sizes = 1, [q[1:] for q in things]
                for a, b in zip(sizes, sizes[1:]):
                    n = n + 1 if a == b else 1
                    row = max(row, n)
            letters = [t for *_, t in words for t in t.split() if any(c.isalpha() for c in t) and len(t) > 2]
            print('OUTSIDE', json.dumps({'kit': name, 'long': round(L, 1), 'glass_m2': round(glass, 1), 'glass': round(glass / (L * (HIGH - LOW)), 2), 'panes': len(seen), 'row': row,
                                         'words': len(letters), 'signs': len(words), 'what': [t for *_, t in words]}, ensure_ascii=False), flush=True)
        importlib.import_module(f'look_{name}').make(finish, 'outside')


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['train', 'rooms'])
