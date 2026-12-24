class CompilarJob < ActiveJob::Base
  def perform(id)
    c = Compilacao.find(id)
    d = Compilador.pede("compilar", { placa: c.placa, codigo: c.codigo }, espera: 240)
    c.update!(situacao: d["ok"] ? "pronta" : "erro", binario: d["binario"], erros: d["erros"] || [], info: d["info"] || {}, ms: d["ms"])
  rescue StandardError => e
    Rails.logger.error("compilador: #{e.class} #{e.message}")
    c&.reload&.update(situacao: "falha", erros: [{ linha: 1, mensagem: "O compilador não respondeu. Tente de novo em instantes." }])
  end
end
