class Resposta < ApplicationRecord
  belongs_to :usuario
  belongs_to :questao
  belongs_to :lista, optional: true
end
