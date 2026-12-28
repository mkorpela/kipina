#!/bin/sh
# Runs the heavy steps on another machine, in one folder there.
#
#   KIPINA_MAC=user@host sh tools/mac.sh push            copy the sources over, but nothing that is made there
#   KIPINA_MAC=user@host sh tools/mac.sh run <command>   run a command in the copy
#   KIPINA_MAC=user@host sh tools/mac.sh pull <path>     bring a file or folder back
set -e
HOST=${KIPINA_MAC:?set KIPINA_MAC to user@host}
DIR=kipina-work/src
cd "$(dirname "$0")/.."
case "$1" in
  push) tar cf - --exclude=node_modules --exclude=web/art --exclude=web/music --exclude=web/js/atlas.js --exclude=web/js/wasm.js package.blood engine tools web $2 2>/dev/null | ssh -o BatchMode=yes "$HOST" "mkdir -p $DIR && cd $DIR && rm -rf engine && tar xf -" ;;
  run) shift; ssh -o BatchMode=yes "$HOST" "cd $DIR && . ../env.sh && $*" ;;
  pull) ssh -o BatchMode=yes "$HOST" "cd $DIR && COPYFILE_DISABLE=1 tar cf - $2" | tar xf - ;;
  *) sed -n 2,7p "$0"; exit 1 ;;
esac
