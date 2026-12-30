#!/bin/sh
# Runs the heavy steps on another machine, in one folder there. Its name can also be set once for this copy of the
# repository, with: git config kipina.host user@host
#
#   KIPINA_MAC=user@host sh tools/mac.sh push            copy the sources over, but no art, music or built files;
#                                                        then name the files of the page that differ
#   KIPINA_MAC=user@host sh tools/mac.sh run <command>   run a command in the copy
#   KIPINA_MAC=user@host sh tools/mac.sh pull <path>     bring a file or folder back
#   KIPINA_MAC=user@host sh tools/mac.sh send <path>     copy a file or folder over, art and music too
#   KIPINA_MAC=user@host sh tools/mac.sh same            does the page there have the same files as here?
set -e
HOST=${KIPINA_MAC:-$(git config kipina.host || true)}
: "${HOST:?set KIPINA_MAC to user@host, or: git config kipina.host user@host}"
DIR=${KIPINA_DIR:-kipina-work/src}
cd "$(dirname "$0")/.."
list='find web -type f ! -name "._*" -exec cksum {} +'
same() {
  here=$(eval "$list" | tr -d '*' | awk '{print $3, $1}' | sort)
  there=$(ssh -n -o BatchMode=yes "$HOST" "cd $DIR && $list" | awk '{print $3, $1}' | sort)
  odd=$(printf '%s\n%s\n' "$here" "$there" | sort | uniq -u | cut -d' ' -f1 | sort -u)
  [ -z "$odd" ] && { echo "the page is the same there and here"; return 0; }
  echo "NOT the same there and here:"; echo "$odd"; return 1
}
case "$1" in
  push) tar cf - --exclude=node_modules --exclude=web/art --exclude=web/music --exclude=web/js/atlas.js --exclude=web/js/wasm.js package.blood package.lock engine tools web $2 2>/dev/null | ssh -o BatchMode=yes "$HOST" "mkdir -p $DIR && cd $DIR && rm -rf engine && tar xf -"; same || true ;;
  run) shift; ssh -o BatchMode=yes "$HOST" "cd $DIR && . ../env.sh && $*" ;;
  pull) ssh -o BatchMode=yes "$HOST" "cd $DIR && COPYFILE_DISABLE=1 tar cf - $2" | tar xf - ;;
  send) COPYFILE_DISABLE=1 tar cf - $2 | ssh -o BatchMode=yes "$HOST" "cd $DIR && tar xf -" ;;
  same) same ;;
  *) sed -n 2,10p "$0"; exit 1 ;;
esac
