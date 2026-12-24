require "test_helper"
require "socket"
class CompilarJobTest < ActiveSupport::TestCase
  # Uma resposta que o banco recusa não pode deixar o pedido preso em "fila".
  test "falha ao gravar o binário vira falha, e não fila eterna" do
    porta = TCPServer.new("127.0.0.1", 0)
    corpo = { ok: true, binario: "a\0b", ms: 1 }.to_json
    t = Thread.new { s = porta.accept; s.readpartial(4096); s.write "HTTP/1.1 200 OK\r\nContent-Length: #{corpo.bytesize}\r\nConnection: close\r\n\r\n#{corpo}"; s.close }
    antes, Rails.configuration.x.compilador = Rails.configuration.x.compilador, "http://127.0.0.1:#{porta.addr[1]}"
    c = Compilacao.create!(resumo: SecureRandom.hex(32), placa: Compilacao::PLACAS[1], codigo: "x")
    CompilarJob.perform_now(c.id)
    assert_equal "falha", c.reload.situacao
  ensure
    Rails.configuration.x.compilador = antes
    t&.join(2)
  end
end
