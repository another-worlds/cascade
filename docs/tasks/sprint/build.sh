#!/bin/sh
# Puts every assignment together: the body, the common parts, the names. sh build.sh
cd "$(dirname "$0")" || exit 1
one() { # file, computer, the common parts in between
  f=$1; pc=$2; shift 2; id=$(sed -n '1s/^# ТЗ \([^ .]*\).*/\1/p' "parts/$f.body.md")
  { cat "parts/$f.body.md"; for p in "$@"; do cat "parts/$p.md"; done; cat "parts/$pc.md"; } | sed -e "s/@ID@/$id/g" -e "s/@FILE@/$f.md/g" > "${OUT:-drafts}/$f.md"
}
one gameplay pc1 tests duty rules night; one art pc1 thing levels look rules night; one city pc2-paper thing levels look rules night; one station pc2-paper rules night; one world pc2-paper rules night; one schemes pc2-paper thing levels signals rules night
one build-ready pc2 thing levels tests builder rules; one build-hangars pc2 levels signals tests builder rules; one build-sever pc2 thing levels look tests builder rules; one build-pereval pc2 thing levels look signals tests builder rules; one build-rudny pc2 thing levels look tests builder rules
# When the station gets a place again: one station pc2-paper thing levels look rules night
