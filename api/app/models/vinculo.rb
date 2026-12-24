class Vinculo < ApplicationRecord
  TERMO = "2026-12".freeze
  belongs_to :aluno, class_name: "Usuario"
  belongs_to :responsavel, class_name: "Usuario", optional: true
  before_validation { self.codigo ||= Codigo.novo(8) }
end
