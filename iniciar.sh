#!/bin/bash
# Liga o Faísca inteiro: Postgres, compilador, API e site.  ./iniciar.sh [parar]
set -e
cd "$(dirname "$0")"
if [ "$1" = "parar" ]; then docker compose stop; echo "Faísca parado. Seus dados continuam guardados."; exit 0; fi
command -v docker >/dev/null || { echo "Instale o Docker Desktop: https://www.docker.com/products/docker-desktop"; exit 1; }
docker info >/dev/null 2>&1 || { echo "Abra o Docker Desktop e rode de novo."; exit 1; }
if [ ! -f web/dist/web/browser/index.html ] || [ -n "$(find web/src web/public web/angular.json web/ngsw-config.json -newer web/dist/web/browser/index.html -type f -print -quit)" ]; then
  command -v npm >/dev/null || { echo "Instale o Node.js 22 ou mais novo: https://nodejs.org"; exit 1; }
  echo "Montando o site..."; (cd web && { [ -d node_modules ] || npm ci; } && npx ng build)
fi
grep -qs '^SENHA_DEMO=' .env || { (umask 077; echo "SENHA_DEMO=$(openssl rand -hex 6)" >> .env); echo "Senha das contas de demonstração criada no arquivo .env"; }
echo "Ligando os serviços (a primeira vez demora, porque baixa os compiladores)..."
docker compose up -d --build
printf "Esperando a API"
for i in $(seq 1 90); do curl -fs http://localhost:3050/api/blocos >/dev/null 2>&1 && break; printf "."; sleep 2; [ "$i" = 90 ] && { echo; echo "A API não respondeu. Veja: docker compose logs api"; exit 1; }; done
echo; echo "Pronto: http://localhost:${PORTA:-4300}"
[ -t 1 ] && command -v open >/dev/null && open "http://localhost:${PORTA:-4300}" || true
