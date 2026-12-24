# Procura a conta fora do pedido, para o tempo de resposta não revelar quem existe.
class RecuperarSenhaJob < ActiveJob::Base
  self.log_arguments = false

  def perform(quem)
    contas = quem.include?("@") ? Usuario.where("lower(email) = ?", quem).order(:id).limit(5) : Usuario.where(login: quem)
    contas = contas.select { |u| u.email.present? && u.recuperacoes.where(created_at: 1.hour.ago..).count < Recuperacao::POR_HORA }
    return if contas.empty?
    SenhaMailer.recuperar(contas.first.email, contas.map { |u| [u.login, Recuperacao.link(Recuperacao.abre(u))] }).deliver_now
  rescue StandardError => e
    raise if Rails.env.test?
    Rails.logger.error("e-mail de senha não saiu: #{e.class}")
  end
end
