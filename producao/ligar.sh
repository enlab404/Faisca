#!/bin/bash
# Liga a API e, quando ela responde, o site na porta pedida.
set -e
cd /app
ruby /producao/preparado.rb || bin/rails producao:preparar
rm -f tmp/pids/server.pid
PORT=3000 bin/rails server -b 127.0.0.1 &
for _ in $(seq 1 1200); do (exec 3<>/dev/tcp/127.0.0.1/3000) 2>/dev/null && break; sleep 0.5; done
sed -e "s/listen 80;/listen ${PORT:-10000};/" -e 's#http://api:3000#http://127.0.0.1:3000#' -e 's/\$remote_addr/$quem/' -e 's#root /usr/share/nginx/html;#root /site; port_in_redirect off;#' /producao/nginx.conf > /tmp/site.conf
nginx -c /producao/nginx-geral.conf -g 'daemon off;' &
wait -n # se um dos dois cair, o servidor reinicia
exit 1
