#!/bin/sh
set -eu

cd /demo/comunidade
for foto in treino.jpg academia.webp aluno.webp treinador.webp destaque-academia.webp; do
  printf '%s\t' "$foto"
  base64 -w 0 "$foto"
  printf '\n'
done
