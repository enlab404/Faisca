require "test_helper"
class CadastroTest < ActionDispatch::IntegrationTest
  def com(vars)
    velho = vars.keys.to_h { |k| [k, ENV[k]] }
    ENV.update(vars)
    yield
  ensure
    ENV.update(velho)
  end

  test "com convite, só cria conta quem tem o código" do
    pede :get, "cadastro"
    assert_equal false, json["convite"]
    com("CONVITE" => "Oficina-Teste") do
      pede :get, "cadastro"
      assert_equal true, json["convite"]
      novo = ->(c) { pede :post, "conta", { apelido: "Teste", login: "u#{SecureRandom.hex(4)}", senha: "segredo1", papel: "aluno", faixa_etaria: "12-14", convite: c } }
      [nil, "", "errado"].each { |c| novo[c]; assert_response :forbidden }
      novo[" oficina-teste "]
      assert_response :created
      com("CADASTRO" => "aberto") { novo[nil]; assert_response :created }
    end
  end

  test "em produção sem convite definido o cadastro fica fechado" do
    Rails.env = "production"
    com("CONVITE" => nil) { assert Cadastro.por_convite?; refute Cadastro.aceita?(""); refute Cadastro.aceita?(nil) }
  ensure
    Rails.env = "test"
  end

  test "ADMIN_LOGIN vira administrador ao entrar, só se for professor" do
    conta(papel: "professor", login: "dona.um")
    conta(papel: "aluno", login: "dona.dois")
    { "dona.um" => true, "dona.dois" => false }.each do |login, vale|
      com("ADMIN_LOGIN" => login) { pede :post, "entrar", { login:, senha: "segredo1" } }
      assert_equal vale, json["usuario"]["administrador"]
    end
  end
end
