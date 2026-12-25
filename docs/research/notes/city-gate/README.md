# The run of the east door (Прогон восточной двери «Раскола»)

Status: 2026-12-25, by Claude; the limits В1…В10 were committed before the draft. Not game code. The place is
[gate.md](../../../design/city-update/gate.md).

---

| Файл | Что в нём |
| --- | --- |
| `gate.json` | площадь, корабль, двери, четырнадцать человек с шагами по минутам, вещи, части здания, метки |
| `gate.mjs` | сколько людей идёт через дверь, как корабль и люди делят площадь, проверки В1…В6 |
| `draw.mjs` | пять листов `gate-*.svg` |

```sh
node gate.mjs              # пределы
node gate.mjs marks        # таблица меток для документа
node gate.mjs bake FILE    # минута кадра для сцены; третьим словом минута после 14:00
node draw.mjs              # листы
```

Сцена читает тот же файл: подвинул вещь в `gate.json`, и она сдвинулась на плане и в кадре.
Места работы, остановки и поезда взяты из [city-mountain](../city-mountain/README.md), [city-local](../city-local/README.md) и
[city-people](../city-people/README.md). Высота брюха горы снята лучом в модели города.
