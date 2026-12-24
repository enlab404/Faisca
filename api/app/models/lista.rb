class Lista < ApplicationRecord
  belongs_to :turma
  validates :titulo, length: { in: 2..80, message: "precisa ter de 2 a 80 letras" }
  validates :missoes, presence: { message: "precisam ser escolhidas" }
end
