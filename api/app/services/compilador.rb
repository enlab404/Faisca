require "net/http"
# Conversa com o serviço que traduz os códigos. Na internet ele exige a chave.
class Compilador
  def self.pede(caminho, corpo, espera:)
    u = URI("#{Rails.configuration.x.compilador.chomp('/')}/#{caminho}")
    r = Net::HTTP.start(u.host, u.port, use_ssl: u.scheme == "https", open_timeout: 10, read_timeout: espera) do |h|
      h.post(u.path, corpo.to_json, { "Content-Type" => "application/json", "X-Chave" => ENV["COMPILADOR_CHAVE"] }.compact)
    end
    raise "resposta #{r.code}" unless r.is_a?(Net::HTTPSuccess)
    JSON.parse(r.body)
  end

  # No plano grátis o serviço dorme. Quando alguém abre uma missão de placa, já o acordamos.
  def self.acorda
    return unless ENV["ACORDA_COMPILADOR"] == "1" && (@acordado_em.nil? || @acordado_em < 10.minutes.ago)
    @acordado_em = Time.current
    Thread.new do
      u = URI("#{Rails.configuration.x.compilador.chomp('/')}/saude")
      Net::HTTP.start(u.host, u.port, use_ssl: u.scheme == "https", open_timeout: 10, read_timeout: 120) { |h| h.get(u.path) }
    rescue StandardError
      nil
    end
  end
end
