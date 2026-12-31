#!/bin/sh
set -eu

# O cliente lê o pacote local. O PostgreSQL não recebe acesso ao sistema de arquivos.
cd /demo/midia
for foto in *.jpg *.webp *.png *.mp4; do
  printf '%s\t' "$foto"
  base64 -w 0 "$foto"
  printf '\n'
done
