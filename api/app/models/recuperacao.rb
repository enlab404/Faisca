# Link de uso único para criar uma senha nova.
class Recuperacao < ApplicationRecord
  VALIDADE = 1.hour
  POR_HORA = 3
  belongs_to :usuario

  def self.abre(usuario)
    token = SecureRandom.urlsafe_base64(32)
    where(expira_em: ...Time.current).delete_all
    create!(usuario:, resumo: resumo_de(token), expira_em: VALIDADE.from_now)
    token
  end

  # Troca a senha e derruba todos os aparelhos e links. Devolve nil se o link não vale mais.
  def self.usa(token, senha)
    transaction do
      r = lock.where("expira_em > ?", Time.current).find_by(resumo: resumo_de(token)) or return nil
      r.usuario.troca_senha!(senha)
      r.usuario
    end
  end

  # O endereço vai depois do # para o token não aparecer nos registros do servidor.
  def self.link(token) = "#{Rails.configuration.x.site}/nova-senha##{token}"
  def self.resumo_de(token) = Digest::SHA256.hexdigest(token.to_s)
end
