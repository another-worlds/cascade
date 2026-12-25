"""Twenty people of the mine «Рудный-7» for the model of the world: name, work, need, debt, and the one thing each of them can decide.

    python town_people.py json rudny-people.json      the same fields as docs/world/outpost.json, ready to be read by outpost.mjs
    python town_people.py table                       the tables of rudny-people.md
    python town_people.py sheet FRAMES_DIR look       who owes whom, over the cut of the town (town-cut.jpg of town.py)

A guess of the agent is everything but Tim Morn, Gosha and Madame Zane, who are the model's own.
"""
import json
import math
import os
import sys

import town_data as D

LIVING = 60          # credits a day for bed, food and air: the model's rule
# id, name, work, room of town_data (or yard, faces), wage, purse, need, debt (to, credits, day) or None, promise or '', when, does, what it moves in the model
P = [
    ('tim', 'Тим Морн', 'забойщик у выхода жилы', 'yard', 170, 120, 'накопить 4 000 кр: билет к «Воротам» и первый месяц жилья', None, 'сестре: не лезть под чужие пули', 'денег 4 000', 'покупает билет и улетает', 'на забое одним меньше'),
    ('bragin', 'Савва Брагин', 'машинист подъёма', 'hoist', 190, 90, 'сменщик: второй машинист уехал, он сидит по двенадцать часов', ('vald', 600, 3), '', 'срок долга, а денег нет', 'гонит скип без осмотра каната: 20 суток премии', 'подъём ломается вчетверо чаще; встал подъём, встала вся руда на 1,5 суток'),
    ('orlova', 'Вера Орлова', 'дежурная двора', 'yard', 180, 340, 'глаз на копре: за валом 226 метров, где не видно никого', None, 'Вердер: по тревоге клеть уходит вниз и там стоит', 'налёт на двор', 'опускает клеть или держит её для тех, кто бежит от забоя', 'клеть внизу: город закрыт. Клеть ждёт: «Ржавые» могут взять и её'),
    ('keller', 'Пауль Келлер', 'дробильщик', 'yard', 160, 210, 'зубья: дробилка идёт на семьдесят процентов', ('gosha', 1200, 9), '', 'деталей нет двое суток', 'ставит битые зубья второй раз', 'железа меньше на пятую часть, пока не придёт «Вол» с деталями'),
    ('verder', 'Агата Вердер', 'управляющая', 'office', 260, 1900, 'план: 1 570 т в сутки, иначе «Купол» пришлёт своего человека', None, '«Горну»: титан без перебоев', 'план сорван трое суток подряд', 'разрешает брать руду из столбов', 'железа больше на 8 % десять суток, потом обвал в «Сотах»'),
    ('sato', 'Кейко Сато', 'дежурная поста давления', 'gauge', 170, 480, 'знать, куда уходит воздух: за месяц утечка выросла вдвое', None, 'Вердер: никому не говорить', 'давление ниже 58', 'говорит всем или молчит ещё сутки', 'сказала: закрывают ход к «Инею», и «Пузырь» отрезан'),
    ('dev', 'Рохан Дев', 'аппаратчик кислородного цеха', 'oxygen', 180, 150, '1,2 т титановой руды в сутки и ток', ('marsh', 900, 6), '', 'титан весь ушёл в «Горн»', 'сам снимает ковш с конвейера', 'титана «Горну» меньше на полпроцента, город дышит'),
    ('falk', 'Марен Фальк', 'стволовая, вторая смена', 'stage', 150, 260, 'чтобы на доске не осталось пустых крючков', None, 'Стрижу: ждать его до конца смены', 'жетон не вернулся к полуночи', 'не даёт поднимать руду, пока человека не найдут', 'подъём стоит 4 часа, 260 т руды внизу'),
    ('prus', 'Ян Прус', 'слесарь скафандров', 'suits', 160, 70, 'пряжки и уплотнители: из 48 скафандров целы 39', ('vald', 400, 3), '', 'скафандров меньше, чем людей в смене', 'выдаёт залатанный и не пишет об этом', 'смена выходит полной; раз в месяц кто-то возвращается без сознания'),
    ('nunes', 'Карла Нуньес', 'фельдшер', 'clinic', 190, 620, 'лекарства: трое кашляют стеклянной пылью', None, 'Гаю: не говорить, где артель её надышалась', 'лекарств на двое суток', 'просит «Кордон» и называет «Стекло»', 'лекарства идут первым «Волом»; «Кордон» узнаёт про «Норы»'),
    ('berg', 'Лейф Берг', 'маркшейдер', 'office', 200, 330, 'карта «Нор»: без неё рудник однажды вскроет чужой ход', ('zane', 1500, 8), '', 'срок долга, а денег нет', 'продаёт карту: Зейн за долг или «Кордону» за 1 500', '«Ржавые» знают дорогу к восточному замку, или её знает «Кордон»'),
    ('kid', 'Рамон Кид', 'весовщик', 'scale', 140, 45, 'школа для дочери на «Воротах»: 2 200 кр в год', ('zane', 700, 8), '', 'Гай приносит короб без бирки', 'пропускает мимо весов за десятую часть', 'кристаллы идут мимо кассы, 80 кр в сутки ему'),
    ('guy', 'Фома Гай', 'старшина артели', 'artel', 0, 400, 'шестьдесят кредитов в сутки на человека, а медь даёт пять', ('marsh', 3000, 30), 'Вердер: артель копает только медь', 'медь не покрыла еду', 'отправляет дочь к «Колодцу» с кристаллами', '2,3 т кристаллов в сутки уходят «Ржавым» мимо весов'),
    ('lada', 'Лада Гай', 'носит, что велит отец', 'artel', 0, 110, 'уйти с рудника, но не к «Ржавым»', None, 'отцу: никому не показывать дорогу', '«Ржавые» просят провести', 'ведёт их длинным ходом или коротким', 'к восточному замку приходят вчетвером или никто'),
    ('marsh', 'Зоя Марш', 'хозяйка лавки', 'shop', 0, 2600, 'товар: лавка живёт с оборота, а «Вол» приходит раз в пять дней', ('gosha', 800, 9), '', 'артель не платит вторую неделю', 'закрывает артели запись в долг', 'шестнадцать человек идут на забой за зарплатой: железа больше, меди нет'),
    ('vald', 'Бруно Вальд', 'бармен', 'bar', 0, 1500, 'чтобы в день выплаты все пришли к нему раньше, чем к Марш', None, '', 'за сутки до срока', 'требует долги при всех', 'Брагин и Прус решают в тот же день'),
    ('ryabko', 'Нонна Рябко', 'кладовщица', 'store', 140, 190, 'чтобы никто не пересчитал: на полках девятнадцать суток, а не тридцать', None, 'трём семьям: молчать, кому раздала', 'пятые сутки осады', 'говорит правду или режет паёк молча', 'город держится 19 суток вместо 30'),
    ('strizh', 'Олег Стриж', 'крепильщик в «Сотах»', 'faces', 180, 160, 'стойки: деталей дали на треть столбов', ('vald', 700, 4), 'жене: не ходить под третий столб', 'велят резать столб', 'режет или садится под ним и не встаёт', 'железо больше на 8 % или забой 1 стоит двое суток'),
    ('oland', 'Питер Оланд', 'сторож западного замка', 'lock_w', 150, 220, 'спать дома: его пост один на два замка', None, 'Вердер: ночью проверять и восточный', 'ночь после налёта', 'идёт к восточному замку или пишет, что ходил', 'чужих замечают за час или уже внутри'),
    ('yuna', 'Юна Оланд', 'учительница', 'school', 150, 380, 'детские скафандры: детей девятнадцать, скафандров двенадцать', None, 'детям: никто не останется', 'давление ниже 58 или осада', 'собирает деньги на семь скафандров', 'из города нельзя вывести всех, пока их не купят: 7 штук, 4 900 кр'),
]
OUTSIDE = {'gosha': 'Гоша Колесо', 'zane': 'Мадам Зейн'}
NAME = {p[0]: p[1] for p in P} | OUTSIDE


def check():
    owed = {}
    for p in P:
        if p[7]:
            to, cr, day = p[7]
            assert to in NAME, to
            owed[to] = owed.get(to, 0) + cr
    return owed


def as_json(path):
    out = {'about': 'Twenty people of the mine «Рудный-7» and of the town under it, in the fields of docs/world/outpost.json. A proposal of the art session: names, needs, debts and sums are guesses, except Tim. '
                    '`home` is a room of the town, `when`/`does`/`moves` is the one decision of each.',
           'rules': {'living_cr': [LIVING, 'догадка', 'как в outpost.json'], 'crystals_t_day': [2.3, 'посчитано', 'docs/world/places/rudny.md: по 700 кр за тонну хватает на жизнь шестнадцати']},
           'people': [{'id': p[0], 'name': p[1], 'made_up': True, 'work': p[2], 'at': 'rudny', 'home': p[3], 'wage_cr': [p[4], 'догадка', ''], 'purse_cr': [p[5], 'догадка', ''], 'need': p[6],
                       'owes': {'to': p[7][0], 'cr': [p[7][1], 'догадка', ''], 'day': [p[7][2], 'догадка', '']} if p[7] else None, 'promise': p[8], 'when': p[9], 'does': p[10], 'moves': p[11]} for p in P]}
    json.dump(out, open(path, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=1)


def table():
    sys.stdout.reconfigure(encoding='utf8')
    n = lambda v: f'{v:,}'.replace(',', ' ')
    print('| Кто | Работа | Что ему нужно | Долг | Кошелёк, зарплата, кр |\n| --- | --- | --- | --- | --- |')
    for p in P:
        debt = '; '.join(q for q in (f'{n(p[7][1])} кр, {NAME[p[7][0]]}, к {p[7][2]}-м суткам' if p[7] else '', f'слово {p[8]}' if p[8] else '') if q) or '–'
        print(f'| **{p[1]}** | {p[2]} | {p[6]} | {debt} | {n(p[5])}, {p[4] or "нет"} |')
    print('\n| Кто | Когда | Что решает | Что это двигает в модели |\n| --- | --- | --- | --- |')
    for p in P:
        print(f'| **{p[1]}** | {p[9]} | {p[10]} | {p[11]} |')
    print('\n', check(), 'всего', sum(check().values()))


def sheet(frames, look):
    from PIL import Image, ImageDraw, ImageFont
    f = lambda s, b=False: ImageFont.truetype('C:/Windows/Fonts/segoeui%s.ttf' % ('b' if b else ''), s)
    im = Image.open(os.path.join(frames, 'town-cut.jpg')).convert('RGB').resize((1920, 1080), Image.LANCZOS)
    im = im.point(lambda v: int(v * .30 + 8))
    d = ImageDraw.Draw(im)
    rooms = {r[0]: r for r in D.ROOMS}
    SPOT = {'yard': (-30, 60, 1.6), 'hoist': (30, 48, 7), 'faces': (8, 46, -57), 'lock_w': (-45, 48, -36)}
    HAND = {'tim': (150, 300), 'orlova': (150, 420), 'keller': (490, 300), 'bragin': (1010, 372), 'verder': (690, 560), 'berg': (905, 600), 'sato': (330, 690), 'falk': (640, 690), 'prus': (985, 700), 'nunes': (470, 790), 'dev': (410, 905),
            'ryabko': (935, 830), 'strizh': (690, 1000), 'oland': (130, 800), 'yuna': (1165, 590), 'kid': (1650, 640), 'guy': (1660, 760), 'lada': (1560, 870), 'marsh': (1430, 545), 'vald': (1290, 800), 'gosha': (1250, 215), 'zane': (1700, 300)}
    MONEY, WORD = (245, 196, 80), (150, 200, 245)
    for p in P:                               # a thin thread to the place where one works
        x, y = HAND[p[0]]
        r = rooms.get(p[3])
        if r:
            z = D.low((r[2] + r[3]) / 2) + .6 if r[4] == 'F' else D.TIERS.get(r[4], r[4]) if isinstance(r[4], str) else r[4]
            q = D.seen('cut', ((r[2] + r[3]) / 2, D.YC + 6, z + r[6] * .5))
        else:
            q = D.seen('cut', SPOT[p[3]])
        d.line([(x, y), q], fill=(92, 98, 102), width=2)
        d.ellipse([q[0] - 4, q[1] - 4, q[0] + 4, q[1] + 4], fill=(150, 156, 160))

    BEND = {('guy', 'verder'): 330, ('nunes', 'guy'): 175, ('sato', 'verder'): 30, ('oland', 'verder'): -90}

    def arrow(a, b, col, w, dash=False):
        (x0, y0), (x1, y1) = HAND[a], HAND[b]
        L = math.hypot(x1 - x0, y1 - y0)
        ux, uy = (x1 - x0) / L, (y1 - y0) / L
        nx, ny = -uy, ux
        k = BEND.get((a, b), min(60, L * .14))
        Q = []
        for i in range(41):
            t = i / 40
            s = 26 + (L - 58) * t
            h = k * math.sin(math.pi * t)
            Q.append((x0 + ux * s + nx * h, y0 + uy * s + ny * h))
        for i in range(40):
            if not dash or i % 3 < 2:
                d.line([Q[i], Q[i + 1]], fill=col, width=w)
        (ax, ay), (bx, by) = Q[-3], Q[-1]
        g = math.atan2(by - ay, bx - ax)
        d.polygon([(bx + 13 * math.cos(g), by + 13 * math.sin(g)), (bx + 9 * math.cos(g + 2.3), by + 9 * math.sin(g + 2.3)), (bx + 9 * math.cos(g - 2.3), by + 9 * math.sin(g - 2.3))], fill=col)
        return Q[20]
    tags = []
    for p in P:
        if p[7]:
            m = arrow(p[0], p[7][0], MONEY, 3 + p[7][1] // 900)
            tags.append((m, f'{p[7][1]:,}'.replace(',', ' ')))
    for a, b in (('orlova', 'verder'), ('sato', 'verder'), ('guy', 'verder'), ('falk', 'strizh'), ('nunes', 'guy'), ('lada', 'guy'), ('oland', 'verder')):
        arrow(a, b, WORD, 2, True)
    for (x, y), t in tags:
        w = d.textlength(t, font=f(18, True))
        d.rectangle([x - w / 2 - 5, y - 12, x + w / 2 + 5, y + 12], fill=(18, 20, 23))
        d.text((x, y - 1), t, font=f(18, True), fill=MONEY, anchor='mm')
    owed = check()
    for k, (x, y) in HAND.items():
        out = k in OUTSIDE
        q = next((p for p in P if p[0] == k), None)
        lack = q and q[7] and q[5] < q[7][1]
        col = (236, 92, 70) if lack else (120, 214, 140) if k in owed else (214, 216, 212)
        d.ellipse([x - 15, y - 15, x + 15, y + 15], fill=col, outline=(18, 20, 23), width=3)
        a, b = NAME[k], ('снаружи, должны %s' % f'{owed[k]:,}'.replace(',', ' ') if out else q[2])
        w = max(d.textlength(a, font=f(18, True)), d.textlength(b, font=f(15)))
        x2 = x + 20 if x + 24 + w < 1910 else x - 24 - w
        d.rectangle([x2, y - 19, x2 + w + 8, y + 21], fill=(18, 20, 23))
        d.text((x2 + 4, y - 20), a, font=f(18, True), fill=(240, 240, 236))
        d.text((x2 + 4, y + 1), b, font=f(15), fill=(178, 182, 182))
    d.text((40, 24), 'Кто кому должен', font=f(34, True), fill=(240, 240, 236))
    for i, (c, t) in enumerate((((236, 92, 70), 'в кошельке меньше, чем долг'), ((120, 214, 140), 'кому должны'), (MONEY, 'деньги, кредитов'), (WORD, 'слово, которое дал'))):
        y = 84 + i * 30
        if i < 2:
            d.ellipse([44, y, 62, y + 18], fill=c)
        else:
            d.line([(40, y + 9), (66, y + 9)], fill=c, width=4 if i == 2 else 2)
        d.text((76, y - 4), t, font=f(18), fill=(206, 208, 206))
    im.save(os.path.join(look, 'town-people.jpg'), quality=90)


if __name__ == '__main__':
    if sys.argv[1] == 'json':
        as_json(sys.argv[2])
    elif sys.argv[1] == 'table':
        table()
    else:
        sheet(sys.argv[2], sys.argv[3])
