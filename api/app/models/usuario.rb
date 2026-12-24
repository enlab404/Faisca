class Usuario < ApplicationRecord
  PAPEIS = %w[aluno responsavel professor].freeze
  FAIXAS = %w[9-11 12-14 15-17 adulto].freeze
  has_secure_password
  alias_method :senha=, :password=

  has_many :sessoes, dependent: :delete_all
  has_many :recuperacoes, class_name: "Recuperacao", dependent: :delete_all
  has_many :respostas, dependent: :delete_all
  has_many :revisoes, dependent: :delete_all
  has_many :projetos, dependent: :delete_all
  has_many :turmas, foreign_key: :professor_id, dependent: :destroy, inverse_of: :professor
  has_many :matriculas, foreign_key: :aluno_id, dependent: :delete_all, inverse_of: :aluno
  has_one :vinculo, foreign_key: :aluno_id, dependent: :delete, inverse_of: :aluno
  has_many :dependentes, class_name: "Vinculo", foreign_key: :responsavel_id, dependent: :nullify, inverse_of: :responsavel

  before_validation { self.login = login.to_s.strip.downcase; self.apelido = apelido.to_s.strip; self.email = email.to_s.strip.presence }
  validates :login, format: { with: /\A[a-z0-9._-]{3,30}\z/, message: "use de 3 a 30 letras sem acento, números, ponto ou traço" }, uniqueness: { message: "já existe, escolha outro" }
  validates :apelido, length: { in: 2..30, message: "precisa ter de 2 a 30 letras" }
  validates :papel, inclusion: { in: PAPEIS }
  validates :faixa_etaria, inclusion: { in: FAIXAS, message: "não informada" }
  validates :password, length: { minimum: 6, message: "precisa ter pelo menos 6 caracteres" }, allow_nil: true
  validates :email, format: { with: URI::MailTo::EMAIL_REGEXP, message: "inválido" }, length: { maximum: 200 }, if: -> { papel == "responsavel" || email.present? }
  validates :email, absence: { message: "não é pedido a menores de idade" }, if: :menor?

  PAPEIS.each { |p| define_method("#{p}?") { papel == p } }

  # Menor só sincroniza e entra em turma depois que o responsável autoriza.
  def menor? = faixa_etaria != "adulto"
  def autorizado? = !menor? || vinculo&.consentido_em.present?

  # Só adulto guarda e-mail, e a tela mostra apenas o começo e o domínio.
  def email_oculto = email&.sub(/\A(.).*@/, '\1•••@')

  # Troca vinda de recuperação: todos os aparelhos precisam entrar de novo.
  def troca_senha!(nova)
    transaction do
      self.password = nova.to_s
      errors.add(:password, "precisa ter pelo menos 6 caracteres") if nova.blank?
      raise ActiveRecord::RecordInvalid, self if nova.blank?
      save!
      sessoes.delete_all
      recuperacoes.delete_all
    end
  end

  def publico
    { id:, apelido:, login:, papel:, faixa_etaria:, autorizado: autorizado?, administrador:, preferencias:, email_oculto:, codigo_vinculo: (vinculo&.codigo if menor? && !autorizado?) }
  end
end
