FROM ruby:3.4-slim
RUN apt-get update && apt-get install -y --no-install-recommends build-essential libpq-dev libyaml-dev && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY Gemfile Gemfile.lock* ./
RUN bundle install --jobs 4
COPY . .
EXPOSE 3000
CMD ["sh", "-c", "rm -f tmp/pids/server.pid; bin/rails db:prepare && bin/rails conteudo:importar && bin/rails db:seed && exec bin/rails server -b 0.0.0.0"]
