# O menor recebe um código; o responsável entra com a própria conta e autoriza.
class VinculosController < ApplicationController
  before_action :exige_conta

  def create
    return render(json: { erro: "Esta conta não precisa de autorização." }, status: :unprocessable_entity) unless eu.menor?
    render json: { codigo: (eu.vinculo || eu.create_vinculo!).codigo }
  end

  def show
    responsavel!
    v = Vinculo.find_by!(codigo: params[:codigo].to_s.upcase, consentido_em: nil)
    render json: { aluno: v.aluno.apelido, faixa_etaria: v.aluno.faixa_etaria, versao_do_termo: Vinculo::TERMO }
  end

  def autorizar
    responsavel!
    return render(json: { erro: "Leia e aceite o termo para autorizar." }, status: :unprocessable_entity) unless params[:aceito] == true
    v = Vinculo.find_by!(codigo: params[:codigo].to_s.upcase, consentido_em: nil)
    v.update!(responsavel: eu, consentido_em: Time.current, versao_do_termo: Vinculo::TERMO)
    render json: { ok: true }
  end

  def dependentes
    responsavel!
    vs = eu.dependentes.includes(:aluno).to_a
    notas = Progresso.notas(vs.map(&:aluno_id))
    render json: vs.map { |v|
      n = notas[v.aluno_id]
      { id: v.id, apelido: v.aluno.apelido, faixa_etaria: v.aluno.faixa_etaria, consentido_em: v.consentido_em, versao_do_termo: v.versao_do_termo,
        concluidas: n.count { |_, x| x >= Progresso::META }, iniciadas: n.size, ultima_atividade: v.aluno.respostas.maximum(:respondida_em), turmas: Turma.where(id: v.aluno.matriculas.select(:turma_id)).pluck(:nome) }
    }
  end

  # Retirar o consentimento também tira o aluno das turmas.
  def destroy
    v = eu.dependentes.find(params[:id])
    Vinculo.transaction do
      v.aluno.matriculas.delete_all
      v.update!(responsavel: nil, consentido_em: nil, versao_do_termo: nil, codigo: Codigo.novo(8))
    end
    head :no_content
  end

  private

  def responsavel! = eu.responsavel? || nega("Entre com uma conta de responsável para autorizar.")
end
