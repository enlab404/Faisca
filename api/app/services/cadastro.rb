# Em produção o cadastro nasce fechado: pede CONVITE, a não ser que CADASTRO=aberto.
module Cadastro
  def self.por_convite? = ENV["CADASTRO"] != "aberto" && (Rails.env.production? || ENV["CONVITE"].present?)

  def self.aceita?(codigo)
    return true unless por_convite?
    certo = ENV["CONVITE"].to_s.strip.downcase
    certo.present? && ActiveSupport::SecurityUtils.secure_compare(codigo.to_s.strip.downcase, certo)
  end
end
