class Bloco < ApplicationRecord
  TRILHAS = %w[robotica python].freeze
  has_many :missoes, -> { order(:ordem) }
  before_validation { self.titulo = titulo.to_s.strip }
  validates :titulo, length: { in: 3..80, message: "precisa ter de 3 a 80 letras" }
  validates :trilha, inclusion: { in: TRILHAS, message: "não existe" }
end
