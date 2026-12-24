# Transforma o formulário do painel em missão e questões, no mesmo formato da importação da apostila.
class MontaMissao
  PLACAS = %w[uno esp32].freeze
  PECAS = %w[led rgb seg7 botao pot ldr ntc lm35 pilha buzzer dht hcsr04 pir som solo sondas tcrt obstaculo joystick lcd hc595 matriz teclado ir rtc servo motor l298 passo rele toque alto].freeze
  LIBS = /^\s*(?:import|from)\s+(numpy|pandas|matplotlib|sklearn|scipy|joblib)/

  def initialize(missao, dados)
    @m, @d = missao, dados
  end

  def salva!
    antes = @m.conteudo
    @m.bloco = Bloco.find(@d["bloco_id"]) if @d["bloco_id"].present?
    @m.trilha = @m.bloco.trilha
    @m.titulo = linha("titulo")
    robo = @m.trilha == "robotica"
    circ = robo ? circuito : []
    c = { linguagem: robo ? "cpp" : "python", placa: (PLACAS.include?(@d["placa"]) ? @d["placa"] : "uno" if robo), tema: linha("tema").presence, material: linha("material").presence,
          campos: antes["campos"] || {}, teoria: textos("teoria"), montagem: pares("montagem"), codigo: codigo("codigo"), saida: codigo("saida"), varia: @d["varia"] == true, como: textos("como"),
          desafio: linha("desafio", 500), criterio: linha("criterio", 500), figuras: figuras, circuito: circ,
          circuito_desafio: (antes["circuito_desafio"] if circ == antes["circuito"]) }.compact.as_json
    qs = { "codigo" => [c["desafio"], dados_codigo(c, robo)], "marcar_x" => [linha("pergunta", 500), { alternativas:, porque: linha("porque", 1000) }] }
    Missao.transaction do
      @m.id ||= format("N%03d", Contador.proximo("missao"))
      @m.ordem ||= Missao.maximum(:ordem).to_i + 1
      @m.editada = true unless @m.do_painel
      @m.update!(conteudo: c, versao: Digest::SHA256.hexdigest([c, qs, @m.titulo].to_json).first(12))
      qs.each { |tipo, (enunciado, dados)| Questao.find_or_initialize_by(id: "#{@m.id}-#{tipo == 'codigo' ? 'codigo' : 'x'}").update!(missao: @m, tipo:, enunciado:, dados:) }
      @m.questoes.reset
      if @m.publicada && (f = self.class.faltas(@m)).any?
        @m.errors.add(:base, "Falta para publicar: #{f.join(', ')}.")
        raise ActiveRecord::RecordInvalid, @m
      end
    end
    @m
  end

  # O que ainda impede de publicar, em palavras de quem escreve a missão.
  def self.faltas(m)
    c, q = m.conteudo, m.questoes.index_by(&:tipo)
    x, p = q["marcar_x"], q["codigo"]
    alts = Array(x&.dados&.dig("alternativas"))
    conf = p&.dados&.dig("confere") || {}
    [("a teoria" if c["teoria"].blank?), ("o programa" if c["codigo"].blank?), ("a explicação do programa" if c["como"].blank?), ("o desafio" if c["desafio"].blank?), ("quando o desafio está certo" if c["criterio"].blank?),
     ("a solução do desafio" if %w[saida faixa].include?(conf["tipo"]) && p.dados["solucao"].blank?), ("o que procurar na saída" if conf["tipo"] == "saida" && conf["numeros"].blank? && conf["palavras"].blank?), ("a faixa de valores" if conf["tipo"] == "faixa" && conf["faixas"].blank?),
     ("a pergunta do quiz" if x&.enunciado.blank?), ("pelo menos duas alternativas" if alts.size < 2), ("marcar a alternativa certa" if alts.size >= 2 && alts.none? { |a| a["certa"] }), ("a explicação da resposta" if x&.dados&.dig("porque").blank?)].compact
  end

  private

  def linha(k, max = 200) = @d[k].to_s.strip.first(max)
  def codigo(k) = @d[k].to_s.gsub("\r\n", "\n").first(64.kilobytes)
  def textos(k) = Array(@d[k]).map { |t| t.to_s.strip.first(4000) }.reject(&:empty?).first(40)
  def pares(k) = Array(@d[k]).first(40).filter_map { |l| Array(l).first(2).map { |t| t.to_s.strip.first(200) }.then { |a, b| [a, b.to_s] if a.present? } }

  def figuras
    f = Array(@d["figuras"]).map { |n| File.basename(n.to_s) }.first(12)
    f.select { |n| Array(@m.conteudo["figuras"]).include?(n) || Figura.exists?(nome: n) }
  end

  def circuito
    Array(@d["circuito"]).first(40).filter_map do |p|
      next unless p.is_a?(Hash) && PECAS.include?(p["t"])
      p.select { |k, v| k.match?(/\A[a-z0-9_]{1,12}\z/) && Array(v).size <= 16 && Array(v).all? { |x| x.is_a?(Integer) || x == true || x == false || (x.is_a?(String) && x.size <= 60) } }
    end
  end

  def alternativas
    vistas = Set.new
    lista = Array(@d["alternativas"]).select { |a| a.is_a?(Hash) }.map { |a| { "texto" => a["texto"].to_s.strip.first(300), "certa" => a["certa"] == true } }
    lista = lista.select { |a| a["texto"].present? && vistas.add?(a["texto"]) }.first(6)
    certa = lista.index { |a| a["certa"] }
    lista.each_with_index { |a, i| a["certa"] = i == certa }
  end

  def dados_codigo(c, robo)
    sol = codigo("solucao").presence
    antigo = @m.persisted? ? @m.questoes.find_by(tipo: "codigo")&.dados : nil
    # O robô de teste é escrito à mão para algumas missões da apostila; só continua valendo se o desafio e o circuito não mudaram.
    robo_vale = robo && antigo&.dig("confere", "tipo") == "comportamento" && @m.conteudo_was["desafio"] == c["desafio"] && @m.conteudo_was["circuito"] == c["circuito"] && @m.conteudo_was["placa"] == c["placa"]
    { linguagem: c["linguagem"], confere: robo_vale ? { tipo: "comportamento" } : robo ? { tipo: "guiado" } : confere, solucao: sol, saida_base: (c["saida"] unless robo),
      precisa_de: "#{c['codigo']}\n#{sol}".scan(LIBS).flatten.uniq }.compact
  end

  def numero(v) = Float(v.to_s.tr(",", "."), exception: false)

  def confere
    c = @d["confere"].is_a?(Hash) ? @d["confere"] : {}
    case c["tipo"]
    when "saida"
      ns = Array(c["numeros"]).first(20).filter_map { |n| n.is_a?(Hash) && (v = numero(n["v"])) && { v:, tol: (numero(n["tol"]) || 0.011).abs } }
      ps = Array(c["palavras"]).map { |p| p.to_s.strip.first(60) }.reject(&:empty?).first(20)
      { tipo: "saida", numeros: ns, palavras: ps, min: (c["min"].to_i if c["min"].to_i.between?(1, ps.size)) }.compact
    when "faixa"
      { tipo: "faixa", faixas: Array(c["faixas"]).first(6).filter_map { |a, b| (x = numero(a)) && (y = numero(b)) && [x, y].minmax } }
    else { tipo: "guiado" }
    end
  end
end
