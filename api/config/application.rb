require_relative "boot"

require "rails"
require "active_model/railtie"
require "active_job/railtie"
require "active_record/railtie"
require "action_controller/railtie"
require "action_mailer/railtie"
require "rails/test_unit/railtie"

Bundler.require(*Rails.groups)

module Faisca
  class Application < Rails::Application
    config.load_defaults 8.1
    config.autoload_lib(ignore: %w[assets tasks compilar_apostila.rb])
    config.api_only = true
    config.time_zone = "Brasilia"
    config.active_job.queue_adapter = :async
    config.middleware.use Rack::Attack
    config.x.conteudo = ENV.fetch("CONTEUDO", Rails.root.join("../conteudo").to_s)
    config.x.site = (ENV["SITE"].presence || ENV["RENDER_EXTERNAL_URL"].presence)&.chomp("/") || "http://localhost:4300" # endereço usado nos links dos e-mails
    config.x.remetente = ENV["EMAIL_REMETENTE"].presence || "Faísca <nao-responda@localhost>"
    config.x.envia_email = ENV["SMTP_SERVIDOR"].present? || !Rails.env.production?
    config.x.compilador = ENV.fetch("COMPILADOR_URL", "http://localhost:7070")
  end
end
