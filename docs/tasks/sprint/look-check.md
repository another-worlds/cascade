# Слепая проверка вида (The blind look)

Проверено 26 декабря: три помощника, десять просмотров кадров со словом Лёши, все десять приговоров совпали с его. Opus и Sonnet дали одно и то же, поэтому бери Sonnet. Один просмотр: 17–28 секунд, около 0,07 млн единиц.

**Как.** Положи в отдельную папку до трёх новых кадров и два принятых, под безличными именами (`m1`, `m2` …), вперемешку. Принятые:

```sh
git show origin/claude/2026-12-25-samples-by-demand:docs/design/moon-by-demand/look/post-haul.jpg > m5.jpg
git show origin/claude/2026-12-23-station-structure:docs/design/main-station/rush-cross.jpg > m2.jpg
```

**Чего не делать.** Не говорить, где новые, где принятые, чьи они и что о них сказал Лёша. Не давать других файлов.

**Текст помощнику** (подставь пути):

> You are a stranger who sees five pictures of places for a computer game. Look only at these five files with the Read tool and open nothing else (no repository, no notes, no web). All five are meant to show a
> working place of an interstellar civilization of the 25th century, at the level of a big modern science-fiction game such as Star Citizen. Some may succeed, some may fail; nobody tells you which.
> For EACH picture answer briefly, in Russian: 1. Век: какой век и какое место ты бы назвал, если бы не знал замысла, что именно выдаёт этот век. 2. Фантастика 0–10: по формам и конструкциям, а не по подписям.
> 3. Обжитость и связи 0–10: кто здесь что делает, как сюда попадают, на чём всё держится. 4. Зачем это место; если похоже на что-то неуместное, скажи прямо, на что. 5. Худшее, что исправить первым.
> 6. Приговор: «годится» или «вернуть». Be strict and concrete; do not be polite. At most 2500 characters in all. Do not write any files.

**Порог:** «годится», а фантастика и обжитость не ниже, чем этот же помощник поставил худшему из двух принятых кадров. Твёрдое число (6 и 7) вернуло бы и «Обоз»: ему ставили 5–6 и 5–7. Если помощник вернул принятый кадр, проверка не удалась: повтори с другим.
**Граница.** Проверка ловит чужой век, пустоту и «на что похоже». Интересно ли место, решает только Лёша.
