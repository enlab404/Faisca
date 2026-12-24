# Contas para experimentar o sistema na sua máquina. Fora do desenvolvimento nada é criado.
# A senha de todas fica em SENHA_DEMO, no arquivo .env; apague as contas antes de abrir o sistema para outras pessoas.
return unless Rails.env.development?

SENHA_DEMO = ENV["SENHA_DEMO"].to_s
return puts("Sem SENHA_DEMO no .env: contas de demonstração não criadas.") if SENHA_DEMO.blank?

cria = lambda do |login, apelido, papel, faixa, email = nil|
  Usuario.find_by(login:) || Usuario.create!(login:, apelido:, papel:, faixa_etaria: faixa, email:, password: SENHA_DEMO)
end
prof = cria["professora", "Prof. Lia", "professor", "adulto"]
cria["admin", "Equipe Faísca", "professor", "adulto"].update!(administrador: true)
resp = cria["responsavel", "Marta", "responsavel", "adulto", "marta@exemplo.test"]
alunos = [%w[aluna Bia 12-14], %w[davi Davi 9-11], %w[rafa Rafa 15-17]].map { |l, a, f| cria[l, a, "aluno", f] }
alunos.each { |a| (a.vinculo || a.create_vinculo!).update!(responsavel: resp, consentido_em: Time.current, versao_do_termo: Vinculo::TERMO) }
turma = prof.turmas.find_or_create_by!(nome: "Robótica da manhã")
alunos.each { |a| Matricula.find_or_create_by!(turma:, aluno: a) }

if Resposta.none? && Questao.any?
  turma.update!(recado: "Tragam a protoboard na próxima aula.", recado_em: Time.current)
  turma.listas.create!(titulo: "Primeiros circuitos", missoes: %w[A01 A02 A03], prazo: 7.days.from_now)
  alunos.zip([%w[A01 A02 A03 P01 P02], %w[A01], %w[A01 A02 A03 A04 P01 P02 P03 P04]]).each do |a, feitas|
    feitas.each_with_index do |m, i|
      quando = (feitas.size - i).days.ago
      certa = (i + a.id) % 4 != 0
      { "#{m}-codigo" => 100, "#{m}-x" => certa ? 100 : 0 }.each { |q, nota| a.respostas.create!(questao_id: q, nota:, respondida_em: quando) }
      Revisao.registra(a, "#{m}-x", certa, quando.to_date)
    end
  end
end
