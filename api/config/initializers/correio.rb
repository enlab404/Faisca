# Com SMTP_SERVIDOR definido, envia de verdade. Sem ele, só o desenvolvimento grava em tmp/emails.
Rails.application.config.after_initialize do
  ActionMailer::Base.logger = nil # o corpo leva o link de recuperação
  next if Rails.env.test?
  if ENV["SMTP_SERVIDOR"].present?
    ActionMailer::Base.delivery_method = :smtp
    ActionMailer::Base.smtp_settings = { address: ENV["SMTP_SERVIDOR"], port: ENV.fetch("SMTP_PORTA", 587).to_i, user_name: ENV["SMTP_USUARIO"].presence, password: ENV["SMTP_SENHA"].presence,
                                         authentication: (:plain if ENV["SMTP_USUARIO"].present?), enable_starttls: ENV["SMTP_PORTA"] != "465", tls: ENV["SMTP_PORTA"] == "465", open_timeout: 10, read_timeout: 20 }.compact
  elsif Rails.env.development?
    ActionMailer::Base.add_delivery_method :arquivo, CorreioEmArquivo, pasta: Rails.root.join("tmp/emails").to_s
    ActionMailer::Base.delivery_method = :arquivo
  else
    Rails.logger.warn("Sem SMTP_SERVIDOR: a recuperação de senha por e-mail não funciona.")
    ActionMailer::Base.delivery_method = :smtp
    ActionMailer::Base.smtp_settings = { address: "smtp.invalid", open_timeout: 2 }
  end
end
