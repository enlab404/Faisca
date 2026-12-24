class Matricula < ApplicationRecord
  belongs_to :turma
  belongs_to :aluno, class_name: "Usuario"
end
