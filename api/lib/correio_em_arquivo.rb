# Sem provedor de e-mail, no desenvolvimento, cada mensagem vira um arquivo legível em tmp/emails.
class CorreioEmArquivo
  def initialize(opcoes) = @pasta = opcoes.fetch(:pasta)

  def deliver!(msg)
    FileUtils.mkdir_p(@pasta, mode: 0o700)
    File.write(File.join(@pasta, "#{Time.current.strftime('%Y-%m-%d_%H%M%S_%L')}.txt"), "Para: #{msg.to.join(', ')}\nAssunto: #{msg.subject}\n\n#{msg.body.decoded.force_encoding('UTF-8')}", perm: 0o600)
  end
end
