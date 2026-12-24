class SenhasController < ApplicationController
  before_action :exige_conta, only: :do_dependente

  # A resposta é sempre a mesma: quem pergunta não descobre se a conta existe.
  def recuperar
    quem = params[:quem].to_s.strip.downcase.first(200)
    return render(json: { erro: "Escreva seu nome de usuário ou e-mail." }, status: :unprocessable_entity) if quem.blank?
    RecuperarSenhaJob.perform_later(quem)
    head :accepted
  end

  def nova
    u = Recuperacao.usa(params[:token], params[:senha].to_s)
    return render(json: { erro: "Este link já foi usado ou venceu. Peça outro." }, status: :not_found) unless u
    render json: { login: u.login }
  end

  # Aluno menor não tem e-mail: quem cria a senha nova é o responsável que autorizou a conta.
  def do_dependente
    aluno = eu.dependentes.where.not(consentido_em: nil).find(params[:id]).aluno
    nega("Este aluno já cuida da própria senha.") unless aluno.menor?
    return render(json: { erro: "A sua senha não confere." }, status: :unprocessable_entity) unless eu.authenticate(params[:senha_atual].to_s)
    aluno.troca_senha!(params[:senha].to_s)
    render json: { login: aluno.login }
  end
end
