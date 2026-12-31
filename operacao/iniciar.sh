#!/bin/sh
set -eu
while [ "$1" != "--" ]; do
  arquivo="$1/ambiente"
  if [ ! -s "$arquivo" ]; then
    echo "Configuração privada não encontrada." >&2
    exit 1
  fi
  while IFS= read -r linha; do
    export "$linha"
  done < "$arquivo"
  shift
done
shift
exec "$@"
