class TurmasController < ApplicationController
  before_action :exige_conta
  before_action :exige_professor, except: %i[entrar sair]
  before_action :exige_autorizacao, only: :entrar

  def index = render(json: eu.turmas.order(:nome).map { |t| resumo(t) })
  def show = render(json: resumo(turma))
  def create = render(json: resumo(eu.turmas.create!(nome: params[:nome])), status: :created)
  def destroy = turma.destroy! && head(:no_content)

  def entrar
    nega("Só alunos entram em turmas por código.") unless eu.aluno?
    t = Turma.find_by(codigo_entrada: params[:codigo].to_s.strip.upcase) or return render(json: { erro: "Nenhuma turma usa esse código. Confira com o professor." }, status: :not_found)
    Matricula.create_or_find_by!(turma: t, aluno: eu)
    render json: { id: t.id, nome: t.nome }
  end

  def sair
    eu.matriculas.find_by!(turma_id: params[:id]).destroy!
    head :no_content
  end

  def avanco
    Acesso.create!(professor: eu, turma:, acao: "avanco")
    alunos = turma.alunos.order(:apelido).to_a
    ids = alunos.map(&:id)
    notas = Progresso.notas(ids)
    ultimas = Resposta.where(usuario_id: ids).group(:usuario_id).maximum(:respondida_em)
    dificeis = Resposta.where(usuario_id: ids).joins(:questao).group("questoes.id", "questoes.missao_id", "questoes.enunciado", "questoes.tipo")
                       .having("count(*) filter (where nota < 70) > 0").order(Arel.sql("count(*) filter (where nota < 70) desc")).limit(8)
                       .pluck("questoes.id", "questoes.missao_id", "questoes.enunciado", "questoes.tipo", Arel.sql("count(*)"), Arel.sql("count(*) filter (where nota < 70)"))
    provas = Resposta.where(usuario_id: ids, lista_id: turma.listas.select(:id)).group(:lista_id, :usuario_id).average(:nota)
    render json: { turma: resumo(turma), alunos: alunos.map { |a|
                     n = notas[a.id]
                     { id: a.id, apelido: a.apelido, faixa_etaria: a.faixa_etaria, notas: n, concluidas: n.count { |_, x| x >= Progresso::META }, media: n.any? ? (n.values.sum / n.size.to_f).round : nil, ultima: ultimas[a.id], provas: provas.filter_map { |(l, u), m| [l, m.round] if u == a.id }.to_h }
                   },
                   dificeis: dificeis.map { |id, missao, enunciado, tipo, total, erros| { id:, missao:, enunciado:, tipo:, total:, erros: } } }
  end

  def recado
    turma.update!(recado: params[:recado].to_s.strip.presence, recado_em: Time.current)
    render json: resumo(turma)
  end

  def liberar
    m = Missao.find(params[:missao_id])
    if params[:liberada] == false
      turma.liberacoes.where(missao: m).delete_all
    else
      Liberacao.create_or_find_by!(turma:, missao: m)
    end
    render json: resumo(turma)
  end

  def listas
    ms = Missao.publicas.where(id: Array(params[:missoes]).map(&:to_s)).em_ordem.pluck(:id)
    turma.listas.create!(titulo: params[:titulo], missoes: ms, prazo: params[:prazo].presence, prova: params[:prova] == true)
    render json: resumo(turma), status: :created
  end

  def apagar_lista
    turma.listas.find(params[:lista_id]).destroy!
    render json: resumo(turma.reload)
  end

  def remover_aluno
    turma.matriculas.find_by!(aluno_id: params[:aluno_id]).destroy!
    head :no_content
  end

  private

  def turma = @turma ||= eu.turmas.find(params[:id])
  def resumo(t) = { id: t.id, nome: t.nome, codigo: t.codigo_entrada, alunos: t.matriculas.count, recado: t.recado, recado_em: t.recado_em, liberadas: t.liberacoes.pluck(:missao_id), listas: t.listas.order(:created_at).as_json(only: %i[id titulo missoes prazo prova]) }
end
