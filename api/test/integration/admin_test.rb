require "test_helper"
class AdminTest < ActionDispatch::IntegrationTest
  def admin
    t = conta(papel: "professor", login: "adm#{SecureRandom.hex(3)}")
    Usuario.last.update!(administrador: true)
    t
  end
  def completa(bloco) = { bloco_id: bloco, titulo: "Média da semana", teoria: ["Some e divida."], codigo: "print(1)\n", saida: "1\n", como: ["Mostra 1."], desafio: "Mostre a média de 2 e 5.", criterio: "aparece 3,5.", solucao: "print((2+5)/2)",
    confere: { tipo: "saida", numeros: [{ v: "3,5" }], palavras: [] }, pergunta: "Quanto é a média de 4 e 6?", alternativas: [{ texto: "5", certa: true }, { texto: "10" }, { texto: "5" }], porque: "10 / 2 = 5." }

  test "só administrador mexe nos conteúdos, e ninguém vira administrador pelo cadastro" do
    [nil, conta, conta(papel: "professor", administrador: true)].each do |t|
      pede :get, "admin/conteudos", nil, t
      assert_response(t ? :forbidden : :unauthorized)
      pede :post, "admin/missoes", { titulo: "Invasora", bloco_id: Bloco.first.id }, t
      assert_response(t ? :forbidden : :unauthorized)
      pede(:patch, "eu", { administrador: true }, t) if t
    end
    refute Usuario.exists?(administrador: true)
  end

  test "rascunho, publicação, ordem e exclusão" do
    t, aluno = admin, conta
    pede :post, "admin/blocos", { titulo: "Estatística", trilha: "python", texto: "Médias" }, t
    assert_response :created
    bloco = json["id"]
    pede :post, "admin/missoes", { titulo: "Média", bloco_id: bloco }, t
    assert_response :created, response.body
    id = json["id"]
    assert_match(/\AN\d{3}\z/, id)
    pede :get, "missoes/#{id}", nil, aluno
    assert_response :not_found, "rascunho não aparece"
    pede :get, "missoes/#{id}", nil, t
    assert json["rascunho"]
    pede :post, "admin/missoes/#{id}/publicar", { publicada: true }, t
    assert_match "a teoria", json["erro"]
    pede :patch, "admin/missoes/#{id}", completa(bloco), t
    assert_response :ok, response.body
    assert_empty json["faltas"]
    assert_equal 2, json["alternativas"].size, "alternativa repetida sai"
    velha = json["versao"]
    pede :post, "admin/missoes/#{id}/publicar", { publicada: true }, t
    pede :get, "missoes", nil, aluno
    assert_equal [id, 257], [json["missoes"].last["id"], json["missoes"].size]
    assert_includes json["abertas"], id
    pede :patch, "admin/missoes/#{id}", completa(bloco).merge(teoria: []), t
    assert_response :unprocessable_entity
    assert_equal ["Some e divida."], Missao.find(id).conteudo["teoria"], "publicada não fica incompleta"
    pede :patch, "admin/missoes/#{id}", completa(bloco).merge(titulo: "Outro nome"), t
    pede :patch, "admin/missoes/#{id}", completa(bloco).merge(versao: velha), t
    assert_response :conflict
    q = Questao.find("#{id}-codigo").dados
    assert CorrigeNoServidor.confere?(q["confere"], "1\n3.5\n", q["saida_base"])
    pede :post, "admin/missoes", { copiar_de: id, titulo: "Cópia", bloco_id: bloco }, t
    outra = json["id"]
    pede :post, "admin/missoes/#{outra}/mover", { passo: -1 }, t
    pede :get, "admin/conteudos", nil, t
    assert_equal [outra, id], json.last["missoes"].pluck("id")
    pede :post, "respostas", { questao_id: "#{id}-x", escolha: "5" }, aluno
    assert_equal 40, json["notas"][id]
    pede :delete, "admin/missoes/#{id}", nil, t
    assert_match "Oculte", json["erro"]
    pede :delete, "admin/blocos/#{bloco}", nil, t
    assert_response :unprocessable_entity
    pede :delete, "admin/missoes/#{outra}", nil, t
    assert_response :no_content
    pede :post, "admin/missoes", { titulo: "Nova depois", bloco_id: bloco }, t
    refute_equal outra, json["id"], "o código de uma missão apagada não volta"
  end

  test "mudar missão da apostila resiste à importação e pode ser restaurada" do
    t = admin
    pede :get, "admin/missoes/A02", nil, t
    ficha = json
    pede :patch, "admin/missoes/A02", ficha.merge("titulo" => "LED de fora"), t
    assert_response :ok, response.body
    assert_equal "comportamento", json["confere"]["tipo"], "o robô de teste continua"
    refute_nil Missao.find("A02").conteudo["campos"]
    importa
    assert_equal "LED de fora", Missao.find("A02").titulo
    pede :patch, "admin/missoes/A02", json.merge("desafio" => "Outro desafio"), t
    assert_equal "guiado", json["confere"]["tipo"], "desafio novo não usa o teste antigo"
    ENV["RESTAURAR"] = "A02"
    importa
    assert_equal ["LED externo e a Lei de Ohm", "comportamento"], [Missao.find("A02").titulo, Questao.find("A02-codigo").dados["confere"]["tipo"]]
    pede :delete, "admin/missoes/A02", nil, t
    assert_response :unprocessable_entity
  ensure
    ENV.delete("RESTAURAR")
  end

  test "ficha salva sem mudar não altera nenhuma missão da apostila" do
    t = admin
    %w[A01 A40 A54 A100 P01 P50 P99].each do |id|
      antes = [Missao.find(id).conteudo, Questao.where(missao_id: id).order(:id).map(&:dados)]
      pede :get, "admin/missoes/#{id}", nil, t
      pede :patch, "admin/missoes/#{id}", json, t
      assert_response :ok, "#{id}: #{response.body}"
      depois = [Missao.find(id).conteudo, Questao.where(missao_id: id).order(:id).map(&:dados)]
      assert_equal antes[0].except("saida"), depois[0].except("saida"), id
      assert_equal antes[1].map { |d| d.except("precisa_de") }, depois[1].map { |d| d.except("precisa_de") }, id
    end
  end

  test "figura: só imagem de verdade" do
    t = admin
    pede :post, "admin/figuras", { dados: Base64.strict_encode64("<svg onload=alert(1)>") }, t
    assert_response :unprocessable_entity
    png = File.binread(Dir["#{Rails.configuration.x.conteudo}/figuras/*.png"].min_by { |f| File.size(f) })
    pede :post, "admin/figuras", { dados: Base64.strict_encode64(png) }, t
    assert_response :created
    get "/api/figuras/#{json['nome']}"
    assert_equal [200, "image/png", png], [response.status, response.media_type, response.body.b]
  end

  def importa
    antes, $stdout = $stdout, StringIO.new
    Rake::Task["conteudo:importar"].reenable
    Rake::Task["conteudo:importar"].invoke
  ensure
    $stdout = antes
  end
end
