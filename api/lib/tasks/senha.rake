namespace :senha do
  desc "Mostra um link de uso único para a pessoa criar uma senha nova: senha:link[nome.de.usuario]"
  task :link, [:login] => :environment do |_, a|
    u = Usuario.find_by(login: a[:login].to_s.strip.downcase) or abort "Nenhuma conta com esse nome de usuário."
    puts "Confirme antes que a pessoa é dona da conta. Vale 1 hora, uma vez só:", Recuperacao.link(Recuperacao.abre(u))
  end
end
