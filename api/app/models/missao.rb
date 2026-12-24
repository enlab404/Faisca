class Missao < ApplicationRecord
  belongs_to :bloco
  has_many :questoes, dependent: :destroy
  scope :publicas, -> { where(publicada: true) }
  # A ordem de um bloco só vale dentro dele: missões novas entram depois das 200 da apostila.
  scope :em_ordem, -> { joins(:bloco).order("blocos.numero", "missoes.ordem", "missoes.id") }
  validates :titulo, length: { in: 3..120, message: "precisa ter de 3 a 120 letras" }
end
