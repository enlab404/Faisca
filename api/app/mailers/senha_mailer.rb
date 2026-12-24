class SenhaMailer < ActionMailer::Base
  default from: -> { Rails.configuration.x.remetente }
  layout false

  def recuperar(para, contas)
    @contas = contas
    mail(to: para, subject: "Crie uma senha nova no Faísca")
  end
end
