namespace :conteudo do
  desc "Lê a pasta conteudo/ e atualiza blocos, missões e questões. O que foi mudado pelo painel fica como está; RESTAURAR=A01,A02 volta essas missões ao original."
  task importar: :environment do
    raiz = Pathname(Rails.configuration.x.conteudo)
    le = ->(n) { JSON.parse(raiz.join(n).read) }
    base, circuitos, conf, desafios = le["missoes_base.json"], le["circuitos.json"], le["conferencias.json"], le["desafios.json"]
    # O enunciado de P67 traz março (52%), mas 40/75 em janeiro dá 53%.
    # Soluções que mostravam True em vez do valor pedido (ou, em P67, a porcentagem do mês errado).
    troca = { "P50" => ["print(1500 <= r <= 3000)", "print(r)"], "P84" => ["print(0.395 <= ls[np.argmin([custo(l) for l in ls])] <= 0.555)", "print(f\"{ls[np.argmin([custo(l) for l in ls])]:.2f}\")"],
              "P98" => ["print(l.score(X_te, y_te) > 0.93)", "print(f\"{l.score(X_te, y_te):.1%}\")"], "P99" => ["print(arvore.score(X, y) > 0.90)", "print(round(arvore.score(X, y) * 240), \"de 240\")"], "P67" => ["p['mar']", "p.max()"] }
    corrige = { "P67" => { "criterio" => "em janeiro, com 53%. Março vem logo atrás, com 52%." } }
    mudou = 0
    restaura = ENV["RESTAURAR"].to_s.split(",")
    ApplicationRecord.transaction do
      blocos = base["blocos"].to_h do |b|
        x = Bloco.find_or_initialize_by(numero: b["numero"])
        next [b["numero"], x] if x.editado # mudado pelo painel
        x.update!(titulo: b["titulo"], trilha: b["numero"] <= 8 ? "robotica" : "python", texto: b["texto"].first.to_s.sub(/ Origem\z/, ""))
        [b["numero"], x]
      end
      base["missoes"].each_with_index do |m, i|
        m = m.merge(corrige[m["id"]] || {})
        id, robo = m["id"], m["id"].start_with?("A")
        placa = robo ? (id[1..].to_i > 60 ? "esp32" : "uno") : nil
        d = desafios[id] || {}
        circ = circuitos[id] || []
        c = conf[id] || {}
        conteudo = { linguagem: robo ? "cpp" : "python", placa:, tema: m["campos"]["Assunto"], material: m["campos"]["Material"], campos: m["campos"].except("Assunto", "Material"),
                     teoria: m["teoria"], montagem: m["montagem"], codigo: m["codigo"], saida: c["saida"].presence || m["saida"], varia: c["varia"] || false, como: m["como"],
                     desafio: m["desafio"], criterio: m["criterio"], figuras: m["figuras"], circuito: circ, circuito_desafio: d["troca"] || (circ + d["mais"] if d["mais"].present?) }.compact
        sol = raiz.join("solucoes/#{id}.ino")
        solucao = robo ? (sol.read if sol.file?) : m["solucao"].split("# --- solução ---").last.to_s.strip.presence
        if (t = troca[id])
          raise "solução de #{id} mudou" unless solucao.include?(t[0])
          solucao = solucao.sub(t[0]) { t[1] }
        end
        confere = robo ? { tipo: solucao ? "comportamento" : "guiado" } : c["confere"]
        libs = m["codigo"].scan(/^\s*(?:import|from)\s+(numpy|pandas|matplotlib|sklearn|scipy|joblib)/).flatten.uniq
        alts = m["alternativas"].map { |a| { texto: a, certa: a == m["resposta"] } }
        raise "#{id}: gabarito fora das alternativas" unless alts.one? { |a| a[:certa] }
        qs = { "#{id}-codigo" => ["codigo", m["desafio"], { linguagem: conteudo[:linguagem], confere:, solucao:, saida_base: (conteudo[:saida] unless robo), precisa_de: libs }.compact],
               "#{id}-x" => ["marcar_x", m["pergunta"], { alternativas: alts, porque: m["porque"] }] }
        versao = Digest::SHA256.hexdigest([conteudo, qs, m["titulo"]].to_json).first(12)
        x = Missao.find_or_initialize_by(id:)
        next if x.versao == versao || (x.editada && !restaura.include?(id))
        x.ordem ||= i + 1
        x.editada = false
        mudou += 1
        x.update!(trilha: robo ? "robotica" : "python", bloco: blocos[m["bloco"]], titulo: m["titulo"], conteudo:, versao:)
        qs.each { |qid, (tipo, enunciado, dados)| Questao.find_or_initialize_by(id: qid).update!(missao: x, tipo:, enunciado:, dados:) }
      end

      # Módulos escritos em YAML (objetos, algoritmos e estruturas). Entram depois da apostila, com o mesmo formato no banco.
      saidas = raiz.join("modulos_saidas.json").then { |f| f.file? ? JSON.parse(f.read) : {} }
      ModuloYaml.todos(raiz).each do |mod|
        ids = mod["missoes"].map { |m| m["id"] }
        bloco = Missao.where(id: ids, do_painel: false).order(:id).first&.bloco || Bloco.new(numero: Bloco.maximum(:numero).to_i + 1)
        bloco.update!(titulo: mod["titulo"], trilha: mod["trilha"], texto: mod["texto"]) unless bloco.editado
        mod["missoes"].each_with_index do |m, i|
          conteudo, qs = ModuloYaml.monta(mod, m, saidas[m["id"]])
          versao = Digest::SHA256.hexdigest([conteudo, qs, m["titulo"]].to_json).first(12)
          x = Missao.find_or_initialize_by(id: m["id"])
          next if x.versao == versao || (x.editada && !restaura.include?(m["id"]))
          x.ordem ||= 1000 + m["id"][1..].to_i
          x.bloco = bloco unless x.persisted?
          x.editada = false
          mudou += 1
          x.update!(trilha: mod["trilha"], titulo: m["titulo"], conteudo:, versao:)
          qs.each { |qid, (tipo, enunciado, dados)| Questao.find_or_initialize_by(id: qid).update!(missao: x, tipo:, enunciado:, dados:) }
        end
      end
    end
    puts "conteúdo: #{Bloco.count} blocos, #{Missao.count} missões, #{Questao.count} questões (#{mudou} atualizadas)"
  end

  desc "Roda os programas em Python dos módulos em YAML e escreve as saídas: bin/rails conteudo:saidas > conteudo/modulos_saidas.json"
  task saidas: :environment do
    ms = ModuloYaml.todos(Pathname(Rails.configuration.x.conteudo)).select { |m| m["trilha"] == "python" }.flat_map { |m| m["missoes"] }
    puts JSON.pretty_generate(ms.to_h { |m| [m["id"], CorrigeNoServidor.roda_python(m["codigo"]).to_s.rstrip] })
  end
end

namespace :conta do
  desc 'Libera o painel de conteúdos para uma conta: bin/rails "conta:administrador[login]". Para tirar: bin/rails "conta:administrador[login,nao]"'
  task :administrador, %i[login valor] => :environment do |_, a|
    u = Usuario.find_by(login: a[:login].to_s.downcase) or abort "Não existe conta com o login #{a[:login]}."
    abort "Só contas de adulto podem administrar." if u.menor?
    u.update!(administrador: a[:valor] != "nao")
    puts "#{u.login}: administrador #{u.administrador ? 'sim' : 'não'}"
  end
end
