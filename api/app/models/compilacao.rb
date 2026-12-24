class Compilacao < ApplicationRecord
  PLACAS = %w[arduino:avr:uno esp32:esp32:esp32].freeze
  MOTOR = "3".freeze # aumente quando o compilador mudar, para refazer o cache
  def self.resumo_de(placa, codigo) = Digest::SHA256.hexdigest([MOTOR, placa, codigo].join("\0"))
end
