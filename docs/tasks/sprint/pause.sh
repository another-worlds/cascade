#!/bin/sh
# Gives everybody the same word: go on with your own, the assignment comes later. sh pause.sh NUMBER
cd "$(dirname "$0")" || exit 1
for f in gameplay art city station world schemes; do case $f in art) w='Делай отзыв Лёши о «Рудном-7», его не прерывай.';; *) w='Доделай начатый кусок и иди дальше по ночному заданию.';; esac
cat > $f.md <<X
# ПАУЗА-$1. ТЗ ещё готовится

$w Лёша, 26 декабря, 03:47: сначала анализ и проверка гипотез, потом ТЗ. Прежний текст этого файла черновик, по нему не начинай. Уже начала по нему кусок — доделай его и сдай коммитом \`READY\`.

Поставь в фоне (таймаут 2 часа), оно разбудит, когда ТЗ появится:

\`\`\`sh
F=origin/claude/2026-12-26-sprint:docs/tasks/sprint/$f.md; until git fetch -q origin claude/2026-12-26-sprint; N=\$(git show \$F | head -1 | cut -d. -f1); [ -n "\$N" ] && [ "\$N" != "# ПАУЗА-$1" ]; do sleep 120; done; echo "новое: \$N"
\`\`\`
X
done
