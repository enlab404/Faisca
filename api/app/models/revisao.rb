class Revisao < ApplicationRecord
  PASSOS = [1, 3, 7, 21].freeze
  belongs_to :usuario
  belongs_to :questao

  # Erro volta ao início; acerto avança; depois dos 21 dias a questão sai da fila.
  def self.registra(usuario, questao_id, acertou, dia = Date.current)
    r = find_by(usuario:, questao_id:)
    unless acertou
      r ||= new(usuario:, questao_id:)
      return r.update!(intervalo_dias: 1, proxima_data: dia + 1)
    end
    return if r.nil? || r.proxima_data > dia
    prox = PASSOS[PASSOS.index(r.intervalo_dias).to_i + 1]
    prox ? r.update!(intervalo_dias: prox, proxima_data: dia + prox) : r.destroy!
  end
end
