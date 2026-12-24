require "test_helper"
class SenhaTest < ActionDispatch::IntegrationTest
  include ActiveJob::TestHelper
  setup { ActionMailer::Base.delivery_method = :test; ActionMailer::Base.deliveries.clear }
  def pede_link(quem) = perform_enqueued_jobs { pede :post, "recuperar-senha", { quem: } }
  def cartas = ActionMailer::Base.deliveries
  def tokens = cartas.last.body.decoded.force_encoding("UTF-8").scan(/nova-senha#(\S+)/).flatten

  test "link por e-mail troca a senha uma vez e derruba os aparelhos" do
    velho = conta(papel: "responsavel", login: "mae.um", email: "Mae@Exemplo.test")
    pede_link "mae@exemplo.TEST"
    assert_response :accepted
    assert_equal ["Mae@Exemplo.test"], cartas.last.to
    t = tokens.first
    assert_nil Recuperacao.find_by(resumo: t)
    pede :post, "nova-senha", { token: t, senha: "123" }
    assert_response :unprocessable_entity
    pede :post, "nova-senha", { token: t, senha: "" }
    assert_response :unprocessable_entity
    pede :post, "nova-senha", { token: t, senha: "outra-senha" }
    assert_equal "mae.um", json["login"]
    pede :get, "eu", nil, velho
    assert_response :unauthorized
    pede :post, "nova-senha", { token: t, senha: "terceira1" }
    assert_response :not_found
    pede :post, "entrar", { login: "mae.um", senha: "segredo1" }
    assert_response :unauthorized
    pede :post, "entrar", { login: "mae.um", senha: "outra-senha" }
    assert_response :success
  end

  test "resposta igual para quem não existe, sem e-mail ou menor" do
    conta(login: "semmail", email: "")
    conta(login: "menor1", faixa: "12-14", email: "x@exemplo.test")
    assert_nil Usuario.find_by(login: "menor1").email
    corpos = %w[semmail menor1 ninguem ninguem@exemplo.test].map { |q| pede_link(q); [response.status, response.body] }
    conta(login: "prof1", papel: "professor", email: "p@exemplo.test")
    pede_link "prof1"
    assert_equal [[response.status, response.body]], corpos.uniq
    assert_equal 1, cartas.size
    pede :post, "recuperar-senha", { quem: " " }
    assert_response :unprocessable_entity
  end

  test "vencimento, limite por hora e várias contas no mesmo e-mail" do
    conta(login: "duas.a", papel: "professor", email: "d@exemplo.test")
    conta(login: "duas.b", papel: "responsavel", email: "d@exemplo.test")
    pede_link "d@exemplo.test"
    assert_equal 2, tokens.size
    a, b = tokens
    pede :post, "nova-senha", { token: a, senha: "novinha1" }
    assert_equal "duas.a", json["login"]
    travel 61.minutes do
      pede :post, "nova-senha", { token: b, senha: "novinha1" }
      assert_response :not_found
    end
    cartas.clear
    5.times { pede_link "duas.a" }
    assert_equal 3, cartas.size
  end

  test "e-mail de recuperação exige a senha e cancela links antigos" do
    t = conta(login: "adulto1", email: "")
    pede :patch, "eu", { email: "novo@exemplo.test", senha_atual: "errada" }, t
    assert_response :unprocessable_entity
    pede :patch, "eu", { email: "torto", senha_atual: "segredo1" }, t
    assert_response :unprocessable_entity
    pede :patch, "eu", { email: "novo@exemplo.test", senha_atual: "segredo1" }, t
    assert_equal "n•••@exemplo.test", json["usuario"]["email_oculto"]
    pede_link "adulto1"
    link = tokens.first
    pede :patch, "eu", { email: "", senha_atual: "segredo1" }, t
    assert_nil json["usuario"]["email_oculto"]
    pede :post, "nova-senha", { token: link, senha: "novinha1" }
    assert_response :not_found
    m = conta(faixa: "9-11")
    pede :patch, "eu", { email: "m@exemplo.test", senha_atual: "segredo1" }, m
    assert_response :unprocessable_entity
    r = conta(papel: "responsavel")
    pede :patch, "eu", { email: "", senha_atual: "segredo1" }, r
    assert_response :unprocessable_entity
  end

  test "só o responsável que autorizou cria a senha do menor" do
    aluno, mae, outro = conta(login: "filho1", faixa: "9-11"), conta(papel: "responsavel"), conta(papel: "responsavel")
    pede :post, "vinculo", {}, aluno
    cod = json["codigo"]
    pede :post, "vinculo/#{cod}/autorizar", { aceito: true }, mae
    pede :get, "dependentes", nil, mae
    id = json.first["id"]
    pede :post, "vinculos/#{id}/senha", { senha: "novinha1", senha_atual: "segredo1" }
    assert_response :unauthorized
    pede :post, "vinculos/#{id}/senha", { senha: "novinha1", senha_atual: "segredo1" }, outro
    assert_response :not_found
    pede :post, "vinculos/#{id}/senha", { senha: "novinha1", senha_atual: "errada" }, mae
    assert_response :unprocessable_entity
    pede :post, "vinculos/#{id}/senha", { senha: "novinha1", senha_atual: "segredo1" }, mae
    assert_equal "filho1", json["login"]
    pede :get, "eu", nil, aluno
    assert_response :unauthorized
    pede :post, "entrar", { login: "filho1", senha: "novinha1" }
    assert_response :success
    pede :delete, "vinculos/#{id}", nil, mae
    pede :post, "vinculos/#{id}/senha", { senha: "novinha2", senha_atual: "segredo1" }, mae
    assert_response :not_found
  end
end
