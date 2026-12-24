class MissoesController < ApplicationController
  def blocos = render(json: Bloco.order(:numero).as_json(only: %i[id numero titulo trilha texto]))

  def index
    ms = Missao.publicas.em_ordem.pluck(:id, :trilha, :ordem, :titulo, :versao, "blocos.numero", Arel.sql("missoes.conteudo->>'tema'"), Arel.sql("missoes.conteudo->>'placa'"))
    render json: { missoes: ms.each_with_index.map { |(id, trilha, _, titulo, versao, bloco, tema, placa), ordem| { id:, trilha:, ordem:, titulo:, versao:, bloco:, tema:, placa: } }, abertas: (Progresso.abertas(eu) if eu) }
  end

  def show
    m = Missao.includes(:questoes, :bloco).find(params[:id])
    # Rascunho ou oculta: só quem administra abre, ou o aluno que já recebeu a missão em uma lista.
    raise ActiveRecord::RecordNotFound unless m.publicada || eu&.administrador? || (eu&.aluno? && Lista.where(turma_id: eu.matriculas.select(:turma_id)).where("? = any(missoes)", m.id).exists?)
    Compilador.acorda if m.conteudo["placa"]
    em_prova = eu&.aluno? && Lista.where(turma_id: eu.matriculas.select(:turma_id), prova: true).where("prazo is null or prazo >= ?", Date.current).where("? = any(missoes)", m.id).exists?
    qs = m.questoes.sort_by(&:tipo).map { |q| { id: q.id, tipo: q.tipo, enunciado: q.enunciado }.merge(em_prova ? sem_gabarito(q) : q.dados) }
    render json: { id: m.id, trilha: m.trilha, ordem: m.ordem, titulo: m.titulo, versao: m.versao, bloco: { numero: m.bloco.numero, titulo: m.bloco.titulo }, em_prova: !!em_prova, rascunho: !m.publicada, questoes: qs }.merge(m.conteudo)
  end

  def figura
    f = File.join(Rails.configuration.x.conteudo, "figuras", File.basename(params[:nome]))
    expires_in 30.days, public: true
    unless File.file?(f)
      x = Figura.find_by!(nome: params[:nome])
      return send_data(x.dados, type: x.tipo, disposition: "inline")
    end
    send_file f, type: "image/png", disposition: "inline"
  end

  private

  def sem_gabarito(q)
    d = q.dados.except("solucao", "porque", "confere", "saida_base")
    d["alternativas"] = d["alternativas"].map { |a| a.slice("texto") } if d["alternativas"]
    d
  end
end
