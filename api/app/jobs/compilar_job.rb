require "net/http"
class CompilarJob < ActiveJob::Base
  def perform(id)
    c = Compilacao.find(id)
    r = Net::HTTP.start(uri.host, uri.port, open_timeout: 5, read_timeout: 120) { |h| h.post(uri.path, { placa: c.placa, codigo: c.codigo }.to_json, "Content-Type" => "application/json") }
    d = JSON.parse(r.body)
    c.update!(situacao: d["ok"] ? "pronta" : "erro", binario: d["binario"], erros: d["erros"] || [], info: d["info"] || {}, ms: d["ms"])
  rescue StandardError => e
    Rails.logger.error("compilador: #{e.class} #{e.message}")
    c&.reload&.update(situacao: "falha", erros: [{ linha: 1, mensagem: "O compilador não respondeu. Tente de novo em instantes." }])
  end

  private

  def uri = @uri ||= URI("#{Rails.configuration.x.compilador}/compilar")
end
