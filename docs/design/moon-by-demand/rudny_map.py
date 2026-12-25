"""The mine «Рудный-7» among the roads and the services it lives by. The colour says when in its own history each of them came to it.

    python rudny_map.py PATH/TO/mvp-region.json     writes rudny-district.svg

Places and roads: the data of the core. Tonnes, runs, raids and days: the model of the world (docs/world, run.json, metal/README.md, chronicle.md).
"""
from schemes import INK, PAPER, SOFT, Sheet
from demand import NODES, ROADS

RED, GREEN, BLUE, GOLD, GREY = '#8c2f28', '#5f7d43', '#2f6db3', '#c77700', '#b4aea1'
S = Sheet(1240, 940, 'Кто живёт вокруг «Рудного-7»', 'Цвет: когда это появилось в истории рудника. Толщина дороги: сколько по ней едет руды и металла.')
k, X, Y = .0672, 402, 118
at = lambda p: (X + p[0] * k, Y + p[1] * k)
OF = {'r4': (GREEN, 9), 'r5': (GREEN, 15), 'r9': (GREEN, 3), 'r10': (GREEN, 2), 'r6': (GREEN, 2), 'r13': (GOLD, 3), 'r1': (BLUE, 2), 'r2': (BLUE, 2), 'r3': (BLUE, 2)}
trail = [at(p) for p in ((0, 200), (-1700, 3000), (-3008, 5716))]
S.line(trail, RED, 2.6, '7 6')
for i, r in ROADS.items():
    c, w = OF.get(i, (GREY, 1.4))
    p = [at(q) for q in r['pts']]
    if r['a'] in NODES:
        p = [at(NODES[r['a']]['pos'])] + p[1:]
    p[-1] = at(NODES[r['b']]['pos'])
    if i == 'r13':
        p = [at(q) for q in r['pts']]
    S.line(p, c, w, '9 5' if i == 'r13' else '', cap='round')
raid = [at(p) for p in ((3100, 6700), (1200, 6350), (-900, 6250), (-2300, 5980))]       # over open ground, along no road
S.line(raid, GOLD, 2.4, '3 6')
S.poly([raid[-1], (raid[-1][0] + 13, raid[-1][1] - 3), (raid[-1][0] + 11, raid[-1][1] + 9)], GOLD, GOLD)
names = {'settlement': ('«Купол»', 0, -14, 'middle', RED), 'smelter': ('«Горн»', -16, -6, 'end', GREEN), 'garrison': ('«Кордон»', 0, 28, 'middle', GREEN), 'works': ('«Север»', 14, 24, 'start', GREEN), 'hub': ('«Перевал»', 12, -10, 'start', BLUE),
         'icework': ('«Ледник»', -4, -14, 'end', BLUE), 'prison': ('«Тишина»', 0, -14, 'middle', GREY), 'farm': ('Оранжереи', 0, -14, 'middle', GREY), 'raiders': ('«Ржавая»', -4, 28, 'middle', GOLD), 'camp': ('«Семь ветров»', -14, 24, 'end', GREY)}
for i, n in NODES.items():
    x, y = at(n['pos'])
    if i == 'outpost':
        S.dot(x, y, 15, INK)
        S.dot(x, y, 6, PAPER)
        S.text(x - 24, y + 6, '«Рудный-7»', 19, INK, 'end', 600)
        S.text(x - 24, y + 26, '14 человек', 14, SOFT, 'end')
        continue
    if i in names:
        t, dx, dy, a, c = names[i]
        S.dot(x, y, 8, PAPER, c, 3)
        S.text(x + dx, y + dy, t, 15, INK if c != GREY else SOFT, a, 600 if c != GREY else 400)
x, y = at((-1700, 4900))
S.dot(x, y, 5, '#c23b2b')
S.text(x + 16, y + 14, 'Рудный спуск: засада', 13.5, '#c23b2b')
x, y = at((-1250, 4460))
S.rect(x - 6, y - 6, 12, 12, PAPER, BLUE, 2.4)
S.text(x + 14, y + 8, 'пост «17»', 13.5)
S.text(*at((-1900, 2950)), 'тропа старателей', 13.5, RED, 'end')
S.text(at((900, 6420))[0], at((900, 6420))[1] + 24, 'приходят без дороги, из-за вала', 13.5, GOLD, 'middle')
for i, (c, t) in enumerate(((RED, '1. Жила'), (GREEN, '2. Ствол'), (BLUE, '3. Дорога'), (GOLD, '4. Осада'))):
    S.rect(30 + i * 118, 626, 15, 15, c, c)
    S.text(52 + i * 118, 639, t, 15)

rows = ((RED, '«Купол», порт', 'еда, детали, люди', 'первые пришли отсюда пешком; сюда же через сутки', 'попадает краденое, за полцены'),
        (GREEN, 'литейная «Горн», 3,4 км', 'берёт всю руду, 1 500 т в сутки', 'без рудника печь титана гаснет', 'на вторые–пятые сутки'),
        (GREEN, 'застава «Кордон», 5,6 км', 'приезжает через 353 секунды', 'налёт длится 270: рудник не защищают,', 'его отбивают'),
        (BLUE, '«Обоз» и пост «17»', '51 рейс в сутки, «Вол» ещё 48', 'на посту ночуют и чинят дорогу,', 'если рудник закрыт, туда никто не едет'),
        (BLUE, '«Ледник» и «Перевал»', 'вода, 150 кг в сутки', 'три бака рудника держат в тысячи раз больше:', 'их ставили под лодки'),
        (GOLD, '«Ржавые»', 'захват раз в 18 суток', 'держат три-четыре дня, пока у «Кордона»', 'не наберётся 2,5 тонны зарядов'))
S.text(800, 104, 'С кем он работает', 19, weight=600)
for i, (c, a, b, d, e) in enumerate(rows):
    y = 136 + i * 82
    S.rect(800, y - 14, 5, 66, c, c)
    S.text(816, y, a, 16, weight=600)
    S.text(816, y + 19, b, 14.5)
    S.text(816, y + 37, d, 13.5, SOFT)
    S.text(816, y + 53, e, 13.5, SOFT)
S.line([(30, 664), (1210, 664)], GREY, 1.6)
S.text(30, 700, 'Если рудник захвачен: кто и когда это заметит', 19, weight=600)
days = ((0, 'первые сутки', 'печь железа', 'руда кончилась,', 'цена выросла на 14 %'), (3, '2–3 сутки', 'каторга «Тишина»', 'её гонят сверх нормы:', 'она заменяет железо'), (7, '2–5 сутки', 'печь титана', 'гаснет, заменить', 'эту руду нечем'), (14, '14 сутки', '«Ворота»', 'сплава осталось', 'меньше чем на день'), (16.6, '16 сутки', 'стапели', 'стоят: титан больше', 'взять негде'))
S.line([(60, 762), (1180, 762)], INK, 2)
for i, (n, when, who, a, b) in enumerate(days):
    x = 60 + i * 235
    S.dot(x, 762, 8, GOLD if i == 0 else PAPER, INK, 2)
    S.text(x, 744, when, 14, SOFT)
    S.text(x, 794, who, 16, weight=600)
    S.text(x, 815, a, 14)
    S.text(x, 833, b, 14)
S.text(30, 886, 'Обычно захват длится три-четыре дня, и дальше «Горна» его никто не чувствует. Две недели бывают редко: в летописи такой мир один из двенадцати.', 14.5, SOFT)
S.text(30, 908, 'Места и дороги: данные ядра. Тонны, рейсы, налёты и сутки: модель мира. История по эпохам: предложение Клода.', 13.5, SOFT)
S.save('rudny-district.svg')
