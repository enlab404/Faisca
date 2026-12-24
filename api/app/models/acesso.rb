class Acesso < ApplicationRecord
  belongs_to :professor, class_name: "Usuario"
  belongs_to :turma, optional: true
end
