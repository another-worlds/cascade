#!/bin/sh
# Puts every assignment together: the body, the common parts, the names. sh build.sh
cd "$(dirname "$0")" || exit 1
one() { # file, computer, the common parts in between
  f=$1; pc=$2; shift 2; id=$(sed -n '1s/^# ТЗ \([^ .]*\).*/\1/p' "parts/$f.body.md")
  { cat "parts/$f.body.md"; for p in "$@"; do cat "parts/$p.md"; done; cat parts/rules.md "parts/$pc.md"; } | sed -e "s/@ID@/$id/g" -e "s/@FILE@/$f.md/g" > "${OUT:-drafts}/$f.md"
}
one gameplay pc1 duty; one art pc1 thing look; one city pc2-paper thing look; one station pc2-paper; one world pc2-paper; one schemes pc2-paper thing signals
one build-ready pc2 thing builder; one build-hangars pc2 signals builder; one build-sever pc2 thing look builder; one build-pereval pc2 thing look signals builder; one build-rudny pc2 thing look builder
