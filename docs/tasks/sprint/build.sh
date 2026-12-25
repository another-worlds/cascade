#!/bin/sh
# Puts every assignment together: the body, the common parts, the names. sh build.sh
cd "$(dirname "$0")" || exit 1
one() { # file, part of the computer, look or -
  id=$(sed -n '1s/^# ТЗ \([^ .]*\).*/\1/p' "parts/$1.body.md")
  { cat "parts/$1.body.md"; [ "$3" = look ] && cat parts/look.md; cat parts/rules.md "parts/$2.md"; } | sed -e "s/@ID@/$id/g" -e "s/@FILE@/$1.md/g" > "${OUT:-drafts}/$1.md"
}
one gameplay pc1 -; one art pc1 look; one city pc2-paper -; one station pc2-paper -; one world pc2-paper -; one schemes pc2-paper -
one build-ready pc2 -; one build-hangars pc2 -; one build-sever pc2 look; one build-pereval pc2 look; one build-rudny pc2 look
