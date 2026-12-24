require "zlib"
namespace :producao do
  desc "Atualiza o banco e o conteúdo e anota a versão (usado por producao/ligar.sh)"
  task preparar: :environment do
    Rake::Task["db:prepare"].invoke
    Rake::Task["conteudo:importar"].invoke
    Rake::Task["conteudo:compilados"].invoke
    v = File.read("/producao/versao").to_i(16)
    ActiveRecord::Base.connection.execute("insert into contadores (nome, valor) values ('conteudo', #{v}) on conflict (nome) do update set valor = #{v}")
  end
end

namespace :conteudo do
  arquivo = -> { Pathname(Rails.configuration.x.conteudo).join("compilados.json.gz") }

  desc "Compila os programas das missões de placa e guarda em compilados.json.gz: bin/rails conteudo:compila > conteudo/compilados.json.gz"
  task compila: :environment do
    fqbn = { "uno" => Compilacao::PLACAS[0], "esp32" => Compilacao::PLACAS[1] }
    itens = Missao.where(do_painel: false, editada: false).em_ordem.filter_map do |m|
      placa = fqbn[m.conteudo["placa"]] or next
      codigo = m.conteudo["codigo"]
      resumo = Compilacao.resumo_de(placa, codigo)
      c = Compilacao.find_by(resumo:, situacao: "pronta")
      c ||= Compilador.pede("compilar", { placa:, codigo: }, espera: 120).then { |d| d["ok"] ? Compilacao.new(resumo:, placa:, codigo:, binario: d["binario"], info: d["info"], ms: d["ms"]) : (warn("#{m.id}: não compilou"); next) }
      c.slice(:resumo, :placa, :codigo, :binario, :info, :ms)
    end
    $stdout.binmode
    $stdout.write Zlib.gzip(itens.to_json, level: 9)
  end

  desc "Põe no banco os programas já compilados"
  task compilados: :environment do
    next unless arquivo.call.file?
    agora = Time.current
    itens = JSON.parse(Zlib.gunzip(arquivo.call.binread)).map { |c| c.merge("situacao" => "pronta", "erros" => [], "created_at" => agora, "updated_at" => agora) }
    itens.each_slice(10) { |l| Compilacao.upsert_all(l, unique_by: :resumo) }
    puts "programas prontos: #{itens.size}"
  end
end
