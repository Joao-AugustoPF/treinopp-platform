#!/bin/sh
set -eu

case "$TREINOPP_CADASTRO:$DEMO_CONFIRMAR" in
  "fechado:TreinOPP Demo") arquivo=carga.sql ;;
  "fechado:TreinOPP Demo - midias") arquivo=midias.sql ;;
  "fechado:TreinOPP Demo - fotos da agenda") arquivo=fotos-agenda.sql ;;
  "fechado:TreinOPP Demo - aluno") arquivo=aluno.sql ;;
  "fechado:TreinOPP Demo - avisos") arquivo=avisos.sql ;;
  "fechado:TreinOPP Demo - comunidade") arquivo=comunidade.sql ;;
  *) echo "Demonstração não confirmada ou cadastro aberto." >&2; exit 1 ;;
esac
case "$LOGIN_HOST" in
  login.treinopp.com|login.example.org) ;;
  *) echo "Instalação desconhecida." >&2; exit 1 ;;
esac

# O psql não deve receber a URL com a credencial na linha de comando.
senha=${DATABASE_URL#postgres://treinopp_api:}
senha=${senha%%@*}
if [ "$DATABASE_URL" != "postgres://treinopp_api:$senha@treinopp-piloto-db:5432/treinopp?sslmode=disable" ] || [ -z "$senha" ]; then
  echo "Banco diferente do piloto." >&2
  exit 1
fi
unset DATABASE_URL
export PGPASSWORD="$senha" PGSSLMODE=disable PGCONNECT_TIMEOUT=8 PGCLIENTENCODING=UTF8
exec psql -X -q -w -h treinopp-piloto-db -p 5432 -U treinopp_api -d treinopp \
  -v ON_ERROR_STOP=1 -v VERBOSITY=terse -v emissor="https://$LOGIN_HOST/realms/treinopp" \
  -f "/demo/$arquivo"
