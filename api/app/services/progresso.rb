# Nota da missão: 60% código e 40% marcar X. A missão libera a próxima com 70%.
class Progresso
  META = 70
  PESO = { "codigo" => 60, "marcar_x" => 40 }.freeze

  def self.notas(usuario_ids)
    melhores = Resposta.where(usuario_id: usuario_ids).joins(:questao).group(:usuario_id, "questoes.missao_id", "questoes.tipo").maximum(:nota)
    melhores.each_with_object(Hash.new { |h, k| h[k] = {} }) do |((u, m, tipo), nota), r|
      r[u][m] = r[u].fetch(m, 0) + nota * PESO[tipo] / 100.0
    end.each_value { |ms| ms.transform_values!(&:round) }
  end

  # A primeira missão de cada bloco já vem aberta; as demais, em ordem ou por liberação do professor.
  def self.abertas(usuario)
    return Missao.publicas.pluck(:id) unless usuario.aluno?
    minhas = notas([usuario.id])[usuario.id]
    livres = Liberacao.where(turma_id: usuario.matriculas.select(:turma_id)).pluck(:missao_id).to_set
    livres.merge(Lista.where(turma_id: usuario.matriculas.select(:turma_id)).pluck(:missoes).flatten)
    Missao.publicas.order(:ordem, :id).pluck(:id, :bloco_id).group_by(&:last).flat_map do |_, ms|
      anterior_ok = true
      ms.filter_map do |id, _|
        aberta = anterior_ok || livres.include?(id) || minhas.key?(id)
        anterior_ok = minhas.fetch(id, 0) >= META
        id if aberta
      end
    end
  end
end
