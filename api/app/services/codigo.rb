# Códigos curtos, sem letras que se confundem (0/O, 1/I).
module Codigo
  LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".chars.freeze
  def self.novo(n) = Array.new(n) { LETRAS.sample(random: SecureRandom) }.join
end
