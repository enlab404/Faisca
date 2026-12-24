# Site + API em uma imagem só, para publicar (veja render.yaml). No computador, use ./iniciar.sh.
FROM node:24-slim AS site
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npx ng build

FROM ruby:3.4-slim AS gems
RUN apt-get update && apt-get install -y --no-install-recommends build-essential libpq-dev libyaml-dev && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY api/Gemfile api/Gemfile.lock ./
RUN bundle config set without "development test" && bundle install --jobs 4 && rm -rf /usr/local/bundle/cache

FROM ruby:3.4-slim
RUN apt-get update && apt-get install -y --no-install-recommends libpq5 libyaml-0-2 nginx-light && rm -rf /var/lib/apt/lists/* && useradd -m faisca
WORKDIR /app
COPY --from=gems /usr/local/bundle /usr/local/bundle
COPY api/ ./
COPY conteudo/ /conteudo/
COPY --from=site /web/dist/web/browser /site
COPY web/nginx.conf producao/nginx-geral.conf /producao/
COPY producao/ligar.sh producao/preparado.rb /producao/
ENV RAILS_ENV=production CONTEUDO=/conteudo RAILS_MAX_THREADS=5 MALLOC_ARENA_MAX=2 BUNDLE_WITHOUT="development:test" BOOTSNAP=1 BOOTSNAP_CACHE_DIR=/app/tmp/cache
# Muda quando o conteúdo ou o banco mudam. Se for igual ao que está gravado, o servidor liga sem importar tudo de novo.
RUN find /conteudo db/migrate lib/tasks app/services/modulo_yaml.rb -type f | sort | xargs sha256sum | sha256sum | cut -c1-7 > /producao/versao \
 && mkdir -p tmp/pids log && bundle exec bootsnap precompile --gemfile app/ lib/ config/ \
 && SECRET_KEY_BASE=x DATABASE_URL=postgres://x/x bin/rails runner "Rails.application.eager_load!" \
 && chown -R faisca tmp log /producao && chmod -R a+rX /site /conteudo
USER faisca
EXPOSE 10000
CMD ["bash", "/producao/ligar.sh"]
