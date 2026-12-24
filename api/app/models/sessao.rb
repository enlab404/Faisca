class Sessao < ApplicationRecord
  belongs_to :usuario
  def self.abre(usuario)
    token = SecureRandom.urlsafe_base64(32)
    where(expira_em: ...Time.current).delete_all
    create!(usuario:, resumo: Digest::SHA256.hexdigest(token), expira_em: 60.days.from_now)
    token
  end
  def self.do_token(token) = token.present? ? where("expira_em > ?", Time.current).find_by(resumo: Digest::SHA256.hexdigest(token)) : nil
end
