class RespostasController < ApplicationController
  before_action :exige_conta, :exige_autorizacao

  def progresso = render(json: { notas: Progresso.notas([eu.id])[eu.id], abertas: Progresso.abertas(eu), dias: eu.respostas.where(respondida_em: 60.days.ago..).pluck(:respondida_em).map(&:to_date).uniq })

  # Aceita uma ou várias; "chave" evita repetir o que já chegou antes da conexão cair.
  def create
    itens = Array(params[:respostas].presence || [params.permit(:questao_id, :nota, :escolha, :codigo, :chave, :respondida_em, :lista_id)]).first(500)
    feitas = itens.filter_map { |i| registra(i.respond_to?(:permit) ? i.permit(:questao_id, :nota, :escolha, :codigo, :chave, :respondida_em, :lista_id) : i) }
    render json: { gravadas: feitas.size, respostas: feitas.map { |r| { questao_id: r.questao_id, nota: r.nota, tentativa: r.tentativa } } }.merge(notas: Progresso.notas([eu.id])[eu.id], abertas: Progresso.abertas(eu))
  end

  # Modo prova: a correção acontece aqui, e o aluno só recebe a nota.
  def prova
    lista = Lista.where(turma_id: eu.matriculas.select(:turma_id), prova: true).find(params[:lista_id])
    nega("O prazo desta prova terminou.") if lista.prazo && lista.prazo < Date.current
    nega("Você já entregou esta prova.") if eu.respostas.exists?(lista:)
    enviadas = Array(params[:respostas]).index_by { |r| r[:questao_id].to_s }
    questoes = Questao.where(missao_id: lista.missoes).order(:id)
    resultado = Usuario.transaction do
      questoes.filter_map do |q|
        r = enviadas[q.id]
        nota, situacao = CorrigeNoServidor.nota(q, r)
        next({ questao_id: q.id, nota: nil, situacao: }) if nota.nil?
        guarda(q, nota, { escolha: r&.dig(:escolha), codigo: r&.dig(:codigo).to_s.first(64.kilobytes).presence, prova: true }.compact, nil, Time.current, lista)
        { questao_id: q.id, nota:, situacao: }
      end
    end
    validas = resultado.filter_map { |r| r[:nota] }
    render json: { nota: validas.any? ? (validas.sum / validas.size.to_f).round : 0, corrigidas: validas.size, total: questoes.size, itens: resultado }
  end

  def revisao
    rs = eu.revisoes.where(proxima_data: ..Date.current).joins(questao: :missao).where(missoes: { publicada: true }).includes(questao: :missao).order(:proxima_data).limit(30)
    render json: { questoes: rs.map { |r| { id: r.questao_id, tipo: r.questao.tipo, enunciado: r.questao.enunciado, missao: r.questao.missao_id, titulo: r.questao.missao.titulo, intervalo_dias: r.intervalo_dias }.merge(r.questao.tipo == "marcar_x" ? r.questao.dados : {}) },
                   proximas: eu.revisoes.where(proxima_data: Date.current.tomorrow..).group(:proxima_data).order(:proxima_data).limit(7).count }
  end

  private

  def registra(d)
    q = Questao.find_by(id: d[:questao_id]) or return
    nota = q.tipo == "marcar_x" ? CorrigeNoServidor.marcar_x(q, d[:escolha]) : d[:nota].to_i.clamp(0, 100)
    quando = Time.zone.parse(d[:respondida_em].to_s) rescue nil
    quando = Time.current if quando.nil? || quando > 1.hour.from_now || quando < 1.year.ago
    guarda(q, nota, { escolha: d[:escolha], codigo: d[:codigo].to_s.first(64.kilobytes).presence }.compact, d[:chave].presence&.first(64), quando, nil)
  end

  def guarda(q, nota, dados, chave, quando, lista)
    return if chave && eu.respostas.exists?(chave:)
    r = eu.respostas.create!(questao: q, nota:, dados:, chave:, respondida_em: quando, lista:, tentativa: eu.respostas.where(questao: q).count + 1)
    Revisao.registra(eu, q.id, nota >= Progresso::META, quando.to_date)
    r
  rescue ActiveRecord::RecordNotUnique
    nil
  end
end
