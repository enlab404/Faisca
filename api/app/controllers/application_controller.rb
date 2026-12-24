class ApplicationController < ActionController::API
  class Negado < StandardError; end
  rescue_from(ActiveRecord::RecordNotFound) { render json: { erro: "Não encontrado." }, status: :not_found }
  rescue_from(ActiveRecord::RecordInvalid) { |e| render json: { erro: e.record.errors.map { |x| "#{NOMES[x.attribute] || x.attribute.to_s.humanize} #{x.message}".strip }.first, campos: e.record.errors.to_hash }, status: :unprocessable_entity }
  rescue_from(ActionController::ParameterMissing) { |e| render json: { erro: "Falta informar: #{e.param}." }, status: :bad_request }
  rescue_from(Negado) { |e| render json: { erro: e.message }, status: :forbidden }

  NOMES = { login: "Nome de usuário:", apelido: "Apelido", password: "A senha", faixa_etaria: "Faixa etária", email: "E-mail", nome: "O nome", titulo: "O título", missoes: "As missões", codigo: "O código", recado: "O recado", linguagem: "Linguagem", trilha: "A trilha", base: "" }.freeze

  private

  def token = request.headers["Authorization"].to_s[/\ABearer (.+)\z/, 1]
  def sessao = @sessao ||= Sessao.do_token(token)
  def eu = @eu ||= sessao&.usuario
  def exige_conta = eu || render(json: { erro: "Entre na sua conta para continuar." }, status: :unauthorized)
  def nega(msg) = raise(Negado, msg)
  def exige_professor
    return if performed?
    nega("Só professores podem fazer isso.") unless eu.professor?
  end
  def exige_autorizacao
    return if performed?
    nega("Seu responsável ainda precisa autorizar a conta. Enquanto isso, tudo fica salvo neste aparelho.") unless eu.autorizado?
  end
end
