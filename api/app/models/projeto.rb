class Projeto < ApplicationRecord
  belongs_to :usuario
  validates :nome, length: { in: 1..80, message: "precisa ter até 80 letras" }
  validates :linguagem, inclusion: { in: %w[cpp python] }
  validates :codigo, length: { maximum: 64.kilobytes, message: "passou de 64 KB" }
end
