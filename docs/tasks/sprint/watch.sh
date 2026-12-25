#!/bin/sh
# Waits until an executor hands something in, prints it and ends: sh watch.sh [--once]. What was told is kept in .told (not in git).
cd "$(dirname "$0")" || exit 1; touch .told
until false; do
  git fetch -q origin 2>/dev/null
  new=$(git log --remotes=origin --since='2026-12-26 03:50' --format='%h %cd %s' --date=format:%H:%M | grep -E '^[0-9a-f]+ [0-9:]+ (READY|ВОПРОС|ВОЗВРАТ|ПРОСЬБА) ' | grep -v -F -f .told)
  if [ -n "$new" ]; then echo "$new"; echo "$new" | cut -d' ' -f1 >> .told; exit 0; fi
  [ "$1" = --once ] && { echo "нового нет"; exit 0; }
  sleep 120
done
