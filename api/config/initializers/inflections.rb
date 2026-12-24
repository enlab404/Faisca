ActiveSupport::Inflector.inflections(:en) do |i|
  { "missao" => "missoes", "questao" => "questoes", "sessao" => "sessoes", "liberacao" => "liberacoes", "revisao" => "revisoes", "compilacao" => "compilacoes", "recuperacao" => "recuperacoes" }.each { |s, p| i.irregular s, p }
  %w[usuario vinculo turma matricula bloco lista resposta projeto acesso conta figura].each { |s| i.irregular s, "#{s}s" }
end
