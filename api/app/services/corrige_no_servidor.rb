require "net/http"
# Correção que não depende do aparelho do aluno. A mesma regra existe em web/src/app/nucleo/confere.ts.
class CorrigeNoServidor
  NUMERO = /-?\d{1,3}(?:\.\d{3})+,\d+|-?\d+(?:[.,]\d+)?/

  # Devolve [nota, situação]. Nota nula: o professor precisa conferir.
  def self.nota(q, r)
    return [0, "em branco"] if r.nil?
    return [n = marcar_x(q, r[:escolha]), n == 100 ? "certa" : "errada"] if q.tipo == "marcar_x"
    c = q.dados["confere"]
    return [nil, "o professor confere"] if q.dados["linguagem"] != "python" || !%w[saida faixa].include?(c&.dig("tipo")) || q.dados["precisa_de"].present?
    saida = roda_python(r[:codigo].to_s)
    return [nil, "o professor confere"] if saida.nil?
    confere?(c, saida, q.dados["saida_base"].to_s) ? [100, "certa"] : [0, "a saída não bateu"]
  end

  # As alternativas são embaralhadas na tela, então a escolha viaja como texto.
  def self.marcar_x(q, escolha) = q.dados["alternativas"].any? { |a| a["certa"] && a["texto"] == escolha.to_s } ? 100 : 0

  # Só conta o que o aluno acrescentou: as linhas do programa original saem da comparação.
  def self.confere?(c, saida, base)
    velhas = base.lines.map(&:strip).tally
    novas = saida.lines.map(&:strip).reject { |l| l.empty? || (velhas[l].to_i.positive? && velhas[l] -= 1) }.join("\n")
    ns = novas.scan(NUMERO).map { |t| t.match?(/\.\d{3}.*,/) ? t.delete(".").tr(",", ".").to_f : t.tr(",", ".").to_f }
    return ns.any? { |n| c["faixas"].any? { |a, b| n.between?(a, b) } } if c["tipo"] == "faixa"
    certos = c["numeros"].all? do |e|
      i = ns.index { |n| perto?(n, e) }
      i && ns.delete_at(i)
    end
    certos && palavras_ok?(c, novas)
  end

  def self.perto?(n, e) = (n - e["v"]).abs <= e["tol"] || (e["v"].between?(0.0001, 1) && (n - e["v"] * 100).abs <= e["tol"] * 100)

  def self.palavras_ok?(c, novas)
    sobra = novas.dup
    achadas = c["palavras"].count { |p| sobra.sub!(/(?<![\p{L}\d])#{Regexp.escape(p)}(?![\p{L}\d])/, " ") }
    achadas >= (c["min"] || c["palavras"].size)
  end

  def self.roda_python(codigo)
    r = Net::HTTP.post(URI("#{Rails.configuration.x.compilador}/python"), { codigo: }.to_json, "Content-Type" => "application/json")
    JSON.parse(r.body)["saida"]
  rescue StandardError
    nil
  end
end
