#!/bin/sh
# usage (Git Bash, from anywhere): sh tools/shoot/serveshoot.sh jobs/<file>.json [outdir]
# Serves the slice on 127.0.0.1:8731 only while the shots run, then stops that server (never leave one running).
HERE=$(cd "$(dirname "$0")" && pwd); SL=$(cd "$HERE/../.." && pwd)
(cd "$SL" && exec python -m http.server 8731 --bind 127.0.0.1 >/dev/null 2>&1) &
SRV=$!
sleep 1.5
cd "$HERE" && node shoot.js "$@"
RC=$?
kill $SRV 2>/dev/null
exit $RC
