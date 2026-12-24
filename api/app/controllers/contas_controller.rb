class ContasController < ApplicationController
  before_action :exige_conta, except: %i[create entrar cadastro]

  # O que a tela de entrada precisa saber deste servidor.
  def cadastro = render(json: { convite: Cadastro.por_convite?, email: Rails.configuration.x.envia_email })

  def create
    return render(json: { erro: "Código de convite não confere. Peça a quem cuida do Faísca." }, status: :forbidden) unless Cadastro.aceita?(params[:convite])
    d = params.permit(:apelido, :login, :senha, :papel, :faixa_etaria, :email)
    papel = Usuario::PAPEIS.include?(d[:papel]) ? d[:papel] : "aluno"
    faixa = papel == "aluno" ? d[:faixa_etaria] : "adulto"
    u = Usuario.new(apelido: d[:apelido], login: d[:login], password: d[:senha].to_s, papel:, faixa_etaria: faixa, email: (d[:email] if faixa == "adulto"))
    Usuario.transaction do
      u.save!
      u.create_vinculo! if u.menor?
    end
    render json: { token: Sessao.abre(u), usuario: u.publico }, status: :created
  end

  def entrar
    u = Usuario.find_by(login: params[:login].to_s.strip.downcase)
    # Compara mesmo sem usuário, para o tempo de resposta não revelar quem existe.
    ok = u ? u.authenticate(params[:senha].to_s) : BCrypt::Password.create("x", cost: 12) && false
    return render(json: { erro: "Usuário ou senha não conferem." }, status: :unauthorized) unless ok
    u.update!(administrador: true) if u.professor? && !u.administrador && ENV["ADMIN_LOGIN"].present? && u.login == ENV["ADMIN_LOGIN"].strip.downcase
    render json: { token: Sessao.abre(u), usuario: u.publico }
  end

  def sair
    sessao.destroy!
    head :no_content
  end

  def show = render(json: { usuario: eu.publico, turmas: turmas_do_aluno })

  def update
    d = params.permit(:apelido, :faixa_etaria, preferencias: %i[tema fonte leitura contraste lacunas])
    d.delete(:faixa_etaria) # mudar a idade depois burlaria a autorização do responsável
    if params[:senha].present? || params.key?(:email) # o e-mail recupera a conta, então vale tanto quanto a senha
      return render(json: { erro: "A senha atual não confere." }, status: :unprocessable_entity) unless eu.authenticate(params[:senha_atual].to_s)
      d[:email] = params[:email].to_s if params.key?(:email)
    end
    eu.update!(d)
    eu.recuperacoes.delete_all if params.key?(:email)
    if params[:senha].present?
      eu.update!(password: params[:senha])
      eu.recuperacoes.delete_all
      eu.sessoes.where.not(id: sessao.id).delete_all
    end
    render json: { usuario: eu.publico }
  end

  def exportar
    render json: { gerado_em: Time.current, conta: eu.publico.merge(email: eu.email, criado_em: eu.created_at),
                   respostas: eu.respostas.order(:respondida_em).as_json(except: %i[usuario_id chave]), revisoes: eu.revisoes.as_json(except: :usuario_id),
                   projetos: eu.projetos.as_json(except: :usuario_id), turmas: turmas_do_aluno }
  end

  def destroy
    return render(json: { erro: "A senha não confere." }, status: :unprocessable_entity) unless eu.authenticate(params[:senha].to_s)
    eu.destroy!
    head :no_content
  end

  private

  def turmas_do_aluno
    return [] unless eu.aluno?
    Turma.where(id: eu.matriculas.select(:turma_id)).includes(:professor, :listas).map do |t|
      { id: t.id, nome: t.nome, professor: t.professor.apelido, recado: t.recado, recado_em: t.recado_em, listas: t.listas.order(:prazo).as_json(only: %i[id titulo missoes prazo prova]) }
    end
  end
end
