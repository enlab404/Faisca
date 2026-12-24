require "test_helper"
class FaiscaTest < ActionDispatch::IntegrationTest
  test "visitante lê todas as missões, com gabarito para estudar sem conta" do
    pede :get, "missoes"
    assert_equal 256, json["missoes"].size
    assert_nil json["abertas"]
    pede :get, "missoes/P12"
    assert_equal 1, json["questoes"].find { |q| q["tipo"] == "marcar_x" }["alternativas"].count { |a| a["certa"] }
    get "/api/figuras/..%2Fmissoes_base.json"
    assert_response :not_found
  end

  test "conta: login repetido, senha curta, sessão e saída" do
    t = conta(login: "maria.l")
    pede :post, "conta", { apelido: "Outra", login: "Maria.L", senha: "segredo1", faixa_etaria: "adulto" }
    assert_response :unprocessable_entity
    pede :post, "conta", { apelido: "Outra", login: "curta", senha: "123", faixa_etaria: "adulto" }
    assert_match "6 caracteres", json["erro"]
    pede :post, "entrar", { login: "maria.l", senha: "errada1" }
    assert_response :unauthorized
    pede :get, "eu", nil, t
    assert_equal "maria.l", json["usuario"]["login"]
    pede :delete, "sair", nil, t
    pede :get, "eu", nil, t
    assert_response :unauthorized
  end

  test "menor só grava no servidor depois que o responsável autoriza" do
    menor = conta(faixa: "9-11")
    pede :get, "eu", nil, menor
    codigo = json["usuario"]["codigo_vinculo"]
    pede :post, "respostas", { questao_id: "A01-codigo", nota: 100 }, menor
    assert_response :forbidden
    pede :patch, "eu", { faixa_etaria: "adulto" }, menor
    pede :get, "eu", nil, menor
    assert_equal false, json["usuario"]["autorizado"], "mudar a idade não libera"
    pede :post, "vinculo/#{codigo}/autorizar", { aceito: true }, conta
    assert_response :forbidden, "outro aluno não autoriza"
    resp = conta(papel: "responsavel")
    pede :post, "vinculo/#{codigo}/autorizar", { aceito: false }, resp
    assert_response :unprocessable_entity
    pede :post, "vinculo/#{codigo}/autorizar", { aceito: true }, resp
    assert_response :ok
    pede :post, "respostas", { questao_id: "A01-codigo", nota: 100 }, menor
    assert_response :ok
    pede :get, "dependentes", nil, resp
    assert_equal 1, json.first["iniciadas"]
    pede :delete, "vinculos/#{json.first['id']}", nil, resp
    pede :get, "progresso", nil, menor
    assert_response :forbidden, "retirar o consentimento volta a bloquear"
  end

  test "60% código e 40% marcar X; 70% abre a próxima" do
    t = conta
    pede :get, "progresso", nil, t
    assert_includes json["abertas"], "A01"
    refute_includes json["abertas"], "A02"
    pede :post, "respostas", { questao_id: "A01-codigo", nota: 100 }, t
    assert_equal 60, json["notas"]["A01"]
    refute_includes json["abertas"], "A02"
    pede :post, "respostas", { questao_id: "A01-x", nota: 100, escolha: alternativa("A01-x", false) }, t
    assert_equal 60, json["notas"]["A01"], "a nota enviada pelo aparelho não vale para marcar X"
    pede :post, "respostas", { questao_id: "A01-x", escolha: alternativa("A01-x", true) }, t
    assert_equal 100, json["notas"]["A01"]
    assert_includes json["abertas"], "A02"
  end

  test "a mesma resposta reenviada depois de cair a internet conta uma vez" do
    t = conta
    2.times { pede :post, "respostas", { respostas: [{ questao_id: "P01-codigo", nota: 100, chave: "abc" }, { questao_id: "nao-existe", nota: 1 }] }, t }
    assert_equal 0, json["gravadas"]
    pede :get, "meus-dados", nil, t
    assert_equal 1, json["respostas"].size
  end

  test "revisão volta em 1, 3, 7 e 21 dias" do
    t = conta(login: "revisa")
    u = Usuario.find_by(login: "revisa")
    pede :post, "respostas", { questao_id: "P01-x", escolha: alternativa("P01-x", false) }, t
    dias = []
    4.times do
      r = u.revisoes.first
      dias << r.intervalo_dias
      travel_to r.proxima_data.noon
      pede :get, "revisao/hoje", nil, t
      assert_equal ["P01-x"], json["questoes"].pluck("id")
      pede :post, "respostas", { questao_id: "P01-x", escolha: alternativa("P01-x", true) }, t
      pede :get, "revisao/hoje", nil, t
      assert_empty json["questoes"]
    end
    assert_equal [1, 3, 7, 21], dias
    assert_equal 0, u.revisoes.count
  end

  test "projeto mudado em dois aparelhos não perde versão" do
    t = conta
    pede :post, "projetos", { nome: "Robô", linguagem: "cpp", codigo: "a", circuito: { soltos: ["f1"] } }, t
    id = json["id"]
    pede :patch, "projetos/#{id}", { codigo: "b", versao: 1 }, t
    assert_equal 2, json["versao"]
    pede :patch, "projetos/#{id}", { codigo: "c", versao: 1 }, t
    assert_response :conflict
    assert_equal "b", json["atual"]["codigo"]
    pede :get, "projetos/#{id}", nil, conta
    assert_response :not_found, "outro aluno não abre"
    pede :patch, "projetos/#{id}", { codigo: "x" * 70_000, versao: 2 }, t
    assert_response :unprocessable_entity
  end

  test "turma: entrada, avanço, liberação, lista e isolamento entre professores" do
    prof, outro, aluno = conta(papel: "professor"), conta(papel: "professor"), conta
    pede :post, "turmas", { nome: "Noite" }, aluno
    assert_response :forbidden
    pede :post, "turmas", { nome: "Noite" }, prof
    turma, codigo = json.values_at("id", "codigo")
    pede :post, "turmas/entrar", { codigo: codigo.downcase }, aluno
    assert_response :ok
    pede :post, "turmas/#{turma}/liberar", { missao_id: "A50" }, prof
    pede :get, "progresso", nil, aluno
    assert_includes json["abertas"], "A50"
    pede :post, "respostas", { questao_id: "A50-codigo", nota: 40 }, aluno
    pede :get, "turmas/#{turma}/avanco", nil, prof
    assert_equal({ "A50" => 24 }, json["alunos"].first["notas"])
    assert_equal "A50", json["dificeis"].first["missao"]
    refute json["alunos"].first.key?("email")
    assert_equal 1, Acesso.count
    pede :get, "turmas/#{turma}/avanco", nil, outro
    assert_response :not_found
  end

  test "prova: gabarito escondido e correção no servidor" do
    prof, aluno = conta(papel: "professor"), conta
    pede :post, "turmas", { nome: "Prova" }, prof
    turma, codigo = json.values_at("id", "codigo")
    pede :post, "turmas/entrar", { codigo: }, aluno
    pede :post, "turmas/#{turma}/listas", { titulo: "P1", missoes: %w[P10 A02], prova: true }, prof
    lista = json["listas"].first["id"]
    pede :get, "missoes/P10", nil, aluno
    assert json["em_prova"]
    assert_no_match(/"certa"|"solucao"|"porque"|"confere"|"saida_base"/, response.body)
    codigo = Missao.find("P10").conteudo["codigo"] + "\nprint(365 // 3 * 4)\n"
    com_saida(Missao.find("P10").conteudo["saida"] + "\n484\n") do
      pede :post, "prova/corrigir", { lista_id: lista, respostas: [{ questao_id: "P10-codigo", codigo: }, { questao_id: "P10-x", escolha: alternativa("P10-x", true) }, { questao_id: "A02-x", escolha: alternativa("A02-x", false) }, { questao_id: "A02-codigo", codigo: "x" }] }, aluno
    end
    assert_equal({ "A02-codigo" => nil, "A02-x" => 0, "P10-codigo" => 100, "P10-x" => 100 }, json["itens"].to_h { |i| i.values_at("questao_id", "nota") })
    assert_equal 67, json["nota"]
    pede :post, "prova/corrigir", { lista_id: lista, respostas: [] }, aluno
    assert_response :forbidden, "só entrega uma vez"
  end

  test "apagar a conta leva tudo junto" do
    t = conta(login: "tchau")
    pede :post, "respostas", { questao_id: "A01-codigo", nota: 100 }, t
    pede :delete, "minha-conta", { senha: "outra" }, t
    assert_response :unprocessable_entity
    pede :delete, "minha-conta", { senha: "segredo1" }, t
    assert_response :no_content
    assert_nil Usuario.find_by(login: "tchau")
  end

  test "todas as soluções da apostila passam na conferência e o programa original não" do
    saidas = Dir["#{Rails.configuration.x.conteudo}/.saidas_*.json"].map { |f| JSON.parse(File.read(f)) }.reduce(:merge)
    assert_equal 100, saidas.size
    # Nestas, a solução da apostila responde só True ou cita outra medida; o aluno mostra o número pedido.
    mostra = { "P50" => "2000", "P84" => "0.45", "P98" => "0.96", "P99" => "0.94", "P67" => "jan 53%", "P46" => "1.96%", "P25" => "0.33", "P97" => "0 1 1 0" }
    saidas.each do |id, s|
      d = Questao.find("#{id}-codigo").dados
      next if d["confere"]["tipo"] == "guiado"
      certa = mostra[id] ? "#{s['base']}\n#{mostra[id]}" : s["solucao"]
      assert CorrigeNoServidor.confere?(d["confere"], certa, s["base"]), "#{id} deveria passar"
      refute CorrigeNoServidor.confere?(d["confere"], s["base"], s["base"]), "#{id} original não deveria passar"
    end
  end

  def com_saida(texto)
    original = CorrigeNoServidor.method(:roda_python)
    CorrigeNoServidor.define_singleton_method(:roda_python) { |_| texto }
    yield
  ensure
    CorrigeNoServidor.define_singleton_method(:roda_python, original)
  end
end
