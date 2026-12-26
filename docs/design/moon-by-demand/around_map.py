"""rudny-around.svg: the nine small places round the mine «Рудный-7», to scale, with what each explains.

    python around_map.py
"""
import html
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
C = {1: '#ce584e', 2: '#86ac64', 3: '#a47ce0', 4: '#5c96e0', 5: '#ec9a2c'}
W, H, K, OX, OZ = 1920, 1240, 1.12, 960, 640
X, Z = lambda x: OX + x * K, lambda z: OZ + z * K
out = []
add = out.append
ROAD = [(86, 37), (129, 41), (150, 40), (171, 33), (210, 13), (248, -12), (300, -50), (430, -110), (620, -165), (860, -190)]
# name, stage, x, z of the game (from the middle of the yard), what one sees, what it explains, place of the plate
PLACES = (
    ('Лодка без баков', 1, 40, -430, 'нос торчит из грунта', 'откуда взялись бар и лавка', 1010, 60),
    ('«Оливковая»', 1, -430, 400, 'трещина с тросом', 'зачем сюда вообще пришли', 60, 1060),
    ('«Рудный-1» … «-6»', 2, -700, 210, 'шесть огней в ряд, горят четыре', 'почему рудник седьмой', 60, 760),
    ('Дом у перевала', 2, 205, 74, 'тёмный модуль, дверь наружу', 'ствол никогда не окупался', 1500, 800),
    ('Разъезд', 4, 430, -84, 'карман у дороги, лампа, скамья', 'двум «Обозам» не разойтись', 1500, 640),
    ('Сгоревший «Вол»', 5, 600, -122, 'лежит колёсами к дороге', 'как кончился третий захват', 1500, 330),
    ('Одиннадцать огней', 5, -92, -138, 'ровный ряд на гребне вала', 'кто остался в «Тихом зале»', 60, 200),
    ('Глаз за валом', 5, -330, -60, 'мачта с поникшей головой', 'почему налёт всегда внезапный', 60, 460),
    ('Лебёдка у «Колодца»', 5, 196, -66, 'ночью один красный огонь', 'как «Ржавые» ходят под город', 1500, 120),
)


def text(x, y, t, s=17, c='#e8e8e4', a='start', b=False):
    add('<text x="%.1f" y="%.1f" font-size="%d" fill="%s" text-anchor="%s"%s>%s</text>' % (x, y, s, c, a, ' font-weight="700"' if b else '', html.escape(t)))


add('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" font-family="Segoe UI, Arial, sans-serif"><rect width="%d" height="%d" fill="#1b1e21"/>' % (W, H, W, H))
for r in (200, 400, 600):
    add('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="none" stroke="#33383c" stroke-width="1.4" stroke-dasharray="5 7"/>' % (X(0), Z(0), r * K))
    text(X(r * .54) + 6, Z(r * .84) - 4, '%d м' % r, 14, '#7d8386')
add('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#3a3f42"/><circle cx="%.1f" cy="%.1f" r="%.1f" fill="#26292c" stroke="#565c60"/>' % (X(0), Z(0), 190 * K, X(0), Z(0), 120 * K))
P = ' '.join('%.1f,%.1f' % (X(x), Z(z)) for x, z in ROAD)
add('<polyline points="%s" fill="none" stroke="#26292c" stroke-width="16"/><polyline points="%s" fill="none" stroke="#8b9194" stroke-width="7" stroke-linejoin="round"/>' % (P, P))
text(X(690), Z(-145), 'к «Горну», 3,4 км', 15, '#a9aeb0')
add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#7d8488"/>' % (X(-50), Z(-55), 130 * K, 150 * K))
add('<circle cx="%.1f" cy="%.1f" r="8" fill="#5c96e0" stroke="#fff" stroke-width="2"/>' % (X(78.6), Z(-47.4)))
text(X(14), Z(30), '«Рудный-7»', 18, '#0f1113', 'middle', True)
add('<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="none" stroke="#5c96e0" stroke-width="2.5" stroke-dasharray="7 5"/>' % (X(25), Z(-48), 75 * K, 23 * K))
for i in range(6):                         # the six dry holes
    x, z = -520 - i * 62, 262 - i * 17
    add('<circle cx="%.1f" cy="%.1f" r="6" fill="%s" stroke="#111" fill-opacity="%s"/>' % (X(x), Z(z), C[2], '1' if i not in (1, 4) else '.3'))
    text(X(x), Z(z) + 24, str(6 - i), 14, '#cfd2d0', 'middle')
for i in range(11):                        # the eleven lamps on the crest
    a = math.radians(204 + i * 5.2)
    add('<circle cx="%.1f" cy="%.1f" r="4.4" fill="%s" stroke="#111"/>' % (X(168 * math.cos(a)), Z(168 * math.sin(a)), '#ffd9a0' if i != 7 else '#4a4238'))
add('<path d="M%.1f,%.1f A%.1f,%.1f 0 0 1 %.1f,%.1f" fill="none" stroke="#ec9a2c" stroke-width="2" stroke-dasharray="4 6"/>' % (X(-372), Z(124), 392 * K, 392 * K, X(-310), Z(-240)))
text(X(-380), Z(60), 'дальше видно', 14, C[5], 'end')
text(X(-380) + 14, Z(60), '226 м, где не видно никого', 14, C[5])
for name, st, x, z, see, why, tx, ty in PLACES:
    px, pz = X(x), Z(z)
    if name.startswith('«Рудный-1'):
        px, pz = X(-644), Z(228)
    w = max(len(name) * 11.6, len(see) * 8.3, (len(why) + 2) * 8.3) + 34
    tx = min(tx, W - 30 - w)
    cx = tx if px < tx else tx + w if px > tx + w else px
    cy = ty + 40 if not tx <= px <= tx + w else (ty if pz < ty else ty + 84)
    add('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#d8d8d2" stroke-width="1.4"/><circle cx="%.1f" cy="%.1f" r="9" fill="%s" stroke="#fff" stroke-width="2"/>' % (cx, cy, px, pz, px, pz, C[st]))
    add('<rect x="%.1f" y="%.1f" width="%.1f" height="84" fill="#121417"/><rect x="%.1f" y="%.1f" width="7" height="84" fill="%s"/>' % (tx, ty, w, tx, ty, C[st]))
    text(tx + 20, ty + 25, name, 20, b=True)
    text(tx + 20, ty + 49, see, 15.5, '#c4c8c7')
    text(tx + 20, ty + 71, why, 15.5, C[st])
text(40, 52, 'Вокруг «Рудного-7»', 32, b=True)
text(40, 82, 'что видно издалека и что это объясняет в самом руднике', 17, '#b9bebd')
for i, (k, t) in enumerate(((1, 'Дыра'), (2, 'Ствол'), (4, 'Город'), (5, 'Осада'))):
    add('<rect x="%d" y="1196" width="17" height="17" fill="%s"/>' % (560 + i * 130, C[k]))
    text(584 + i * 130, 1210, '%d. %s' % (k, t), 17, b=True)
text(1880, 1210, 'места предложены, с картой игры не сверены', 14, '#8d9395', 'end')
add('</svg>')
open(os.path.join(HERE, 'rudny-around.svg'), 'w', encoding='utf8', newline='\n').write('\n'.join(out))
