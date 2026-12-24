class Turma < ApplicationRecord
  belongs_to :professor, class_name: "Usuario"
  has_many :matriculas, dependent: :delete_all
  has_many :alunos, through: :matriculas
  has_many :liberacoes, dependent: :delete_all
  has_many :listas, dependent: :destroy
  before_validation { self.codigo_entrada ||= Codigo.novo(6) }
  validates :nome, length: { in: 2..60, message: "precisa ter de 2 a 60 letras" }
  validates :recado, length: { maximum: 500, message: "pode ter até 500 letras" }
end
