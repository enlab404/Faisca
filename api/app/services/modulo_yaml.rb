# Lê os módulos de conteudo/ listados em ARQUIVOS e monta cada missão no mesmo formato da apostila.
module ModuloYaml
  ARQUIVOS = %w[objetos_pilares objetos_projeto objetos_placa algoritmos estruturas].freeze

  def self.todos(raiz) = ARQUIVOS.map { |a| YAML.safe_load(raiz.join("#{a}.yml").read, aliases: true) }

  def self.monta(mod, m, saida)
    robo, id = mod["trilha"] == "robotica", m["id"]
    faltam = %w[titulo tema teoria codigo como desafio criterio solucao pergunta alternativas porque].select { |k| m[k].blank? }
    raise "#{id}: falta #{faltam.join(', ')}" if faltam.any?
    raise "#{id}: falta a regra de correção" if !robo && m["numeros"].blank? && m["palavras"].blank?
    campos = m["campos"] || {}
    c = { linguagem: robo ? "cpp" : "python", placa: (mod["placa"] if robo), tema: m["tema"], material: campos["Material"], campos: campos.except("Material"), teoria: paragrafos(m["teoria"]),
          montagem: m["montagem"] || [], codigo: m["codigo"], saida: saida.to_s, varia: false, como: paragrafos(m["como"]), desafio: m["desafio"], criterio: m["criterio"], figuras: [],
          circuito: m["circuito"] || [], circuito_desafio: m["circuito_desafio"] }.compact
    confere = robo ? { tipo: "comportamento" } : { tipo: "saida", numeros: Array(m["numeros"]).map { |v| { v:, tol: 0.011 } }, palavras: Array(m["palavras"]) }
    alts = m["alternativas"].each_with_index.map { |t, i| { texto: t, certa: i.zero? } }
    [c, { "#{id}-codigo" => ["codigo", m["desafio"], { linguagem: c[:linguagem], confere:, solucao: m["solucao"], saida_base: (saida.to_s unless robo), precisa_de: [] }.compact],
          "#{id}-x" => ["marcar_x", m["pergunta"], { alternativas: alts, porque: m["porque"] }] }]
  end

  def self.paragrafos(t) = t.split(/\n\s*\n/).map(&:squish).reject(&:empty?)
end
