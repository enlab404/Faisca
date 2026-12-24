# Sai com 0 quando o banco já tem esta versão do conteúdo. Não carrega o Rails, para ligar rápido.
require "pg"
begin
  c = PG.connect(ENV.fetch("DATABASE_URL"))
  tem = c.exec("select valor from contadores where nome = 'conteudo'").values.dig(0, 0).to_i
  exit(tem == File.read("/producao/versao").to_i(16) ? 0 : 1)
rescue PG::Error
  exit 1
end
