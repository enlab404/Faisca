ENV["RAILS_ENV"] ||= "test"
require_relative "../config/environment"
require "rails/test_help"
require "rake"
Rails.application.load_tasks
if Missao.none?
  $stdout = StringIO.new
  Rake::Task["conteudo:importar"].invoke
  $stdout = STDOUT
end

class ActionDispatch::IntegrationTest
  parallelize(workers: 1)
  def conta(papel: "aluno", faixa: "adulto", login: "u#{SecureRandom.hex(4)}", **mais)
    pede :post, "conta", { apelido: "Teste", login:, senha: "segredo1", papel:, faixa_etaria: faixa, email: "r@exemplo.test", **mais }
    assert_response :created, response.body
    json["token"]
  end
  def pede(verbo, caminho, dados = nil, token = nil)
    send(verbo, "/api/#{caminho}", params: dados&.to_json, headers: { "Content-Type" => "application/json", "Authorization" => ("Bearer #{token}" if token) }.compact)
  end
  def json = JSON.parse(response.body)
  # Escolha certa e errada de uma questão de marcar X.
  def alternativa(id, certa) = Questao.find(id).dados["alternativas"].find { |a| a["certa"] == certa }["texto"]
end
