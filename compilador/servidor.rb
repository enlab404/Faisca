# Compilador da Faísca. Recebe {placa, codigo} e devolve {ok, binario | erros}.
# Roda num contêiner sem internet; cada envio usa uma pasta temporária que é apagada no fim.
require 'webrick'
require 'json'
require 'tmpdir'
require 'open3'
require 'fileutils'
require 'openssl'

LIMITE = 64 * 1024
TEMPO = (ENV['TEMPO'] || 40).to_i
CHAVE = ENV['CHAVE'].to_s # quando o serviço fica exposto na internet, só a API sabe a chave
VAGAS = SizedQueue.new((ENV['VAGAS'] || 3).to_i)
CABECALHOS_UNO = %w[Arduino.h Servo.h LiquidCrystal.h DHT.h EEPROM.h Wire.h SPI.h IRremote.hpp IRremote.h SoftwareSerial.h
                    math.h stdlib.h string.h stdio.h stdint.h ctype.h avr/io.h avr/interrupt.h avr/pgmspace.h avr/sleep.h avr/wdt.h util/delay.h].freeze
CABECALHOS_ESP = (Dir.chdir("#{__dir__}/esp32/include") { Dir['**/*.h'] } + %w[ArduinoJson.h time.h math.h stdlib.h string.h stdio.h stdint.h ctype.h
                    vector map string algorithm functional]).freeze
TIPO = /(?:(?:static|inline|const|unsigned|signed|struct|long|short|volatile|IRAM_ATTR)\s+)*[A-Za-z_][\w:]*(?:\s*<[^<>;{}]*>)?[\s*&]+(?:IRAM_ATTR\s+)?/

TRADUCOES = [
  [/expected '?;'? .*before '?([^'"]*)'?/, 'Falta ponto e vírgula (;) no fim da linha anterior ou nesta linha.'],
  [/expected ';'/, 'Falta ponto e vírgula (;).'],
  [/'(\w+)' (?:was not declared in this scope|does not name a type)/, 'O nome "%s" não existe aqui. Confira se ele foi criado antes e se está escrito igual, com as mesmas maiúsculas.'],
  [/use of undeclared identifier '(\w+)'/, 'O nome "%s" não existe aqui. Confira se ele foi criado antes e se está escrito igual, com as mesmas maiúsculas.'],
  [/unknown type name '(\w+)'/, 'O tipo ou nome "%s" não existe. Confira a escrita.'],
  [/expected '?\}'? at end of input|expected '\}'/, 'Falta fechar uma chave }. Toda { precisa de uma } correspondente.'],
  [/extraneous closing brace|expected declaration before '\}'/, 'Há uma chave } sobrando.'],
  [/expected '?\)'?/, 'Falta fechar um parêntese ).'],
  [/expected primary-expression|expected expression/, 'Falta um valor ou nome neste ponto da linha.'],
  [/expected unqualified-id/, 'Este comando está fora do lugar. Será que uma chave } fechou antes da hora?'],
  [/too few arguments to function '?([^'(]*)|too few arguments to function call/, 'Faltam valores dentro dos parênteses desta função.'],
  [/too many arguments to function/, 'Há valores demais dentro dos parênteses desta função.'],
  [/no matching function for call to '([^'(]*)/, 'A função "%s" não aceita esses valores.'],
  [/assignment of read-only variable '(\w+)'|cannot assign to variable '(\w+)' with const/, '"%s" é uma constante (const) e não pode mudar de valor.'],
  [/redefinition of '([^']*)'/, '"%s" foi criado duas vezes. Use outro nome ou apague um deles.'],
  [/redeclaration of '([^']*)'/, '"%s" foi criado duas vezes. Use outro nome ou apague um deles.'],
  [/missing terminating (.) character/, 'Falta fechar as aspas (%s).'],
  [/undefined reference to [`']?(\w+)|undefined symbol: (\w+)/, 'Falta escrever a função "%s". Todo programa precisa de setup() e loop().'],
  [/invalid conversion from '([^']*)'/, 'O valor é do tipo "%s", que não combina com o que esta linha espera.'],
  [/request for member '(\w+)'|no member named '(\w+)'/, 'Este objeto não tem nada chamado "%s".'],
  [/section `?\.?\w+'? will not fit|text section exceeds|data section exceeds/, 'O programa ficou maior que a memória da placa.']
].freeze

def traduz(msg)
  TRADUCOES.each do |re, texto|
    m = re.match(msg) or next
    return texto.include?('%s') ? format(texto, m.captures.compact.first.to_s) : texto
  end
  'O compilador não entendeu esta linha. Leia a mensagem técnica logo abaixo.'
end

def erros_de(saida)
  vistos = {}
  saida.scan(/(?:sketch\.ino|sketch\.cpp):(\d+)(?::(\d+))?:\s*(?:fatal )?error:\s*(.+)$/) do |linha, coluna, msg|
    vistos[linha] ||= { linha: linha.to_i, coluna: coluna.to_i, mensagem: traduz(msg), tecnica: msg.strip[0, 300] }
  end
  return vistos.values.first(8) unless vistos.empty?
  m = saida[/undefined (?:reference to|symbol:).*/] || saida[/.*(?:will not fit|exceeds).*/] || saida[/error:.*/] || saida.lines.last(3).join
  [{ linha: 1, coluna: 0, mensagem: traduz(m.to_s), tecnica: m.to_s.strip[0, 300] }]
end

# Recusa inclusões fora da lista e formas de embutir arquivos do servidor.
def proibido(codigo, lista)
  limpo = codigo.gsub(/\\\r?\n/, '').gsub(%r{/\*.*?\*/}m, ' ').gsub(%r{//[^\n]*}, '')
  codigo.gsub(/\\\r?\n/, ' ').lines.each_with_index do |l, i|
    if (m = l.match(/^\s*(?:#|%:|\?\?=)\s*(?:include|include_next|import)\b\s*(.*)/))
      nome = m[1][/\A[<"]([^>"]+)[>"]/, 1]
      return [i + 1, "A biblioteca #{nome || m[1].strip} não está na lista aprovada."] unless nome && lista.include?(nome)
    end
    return [i + 1, 'Este comando do compilador não é permitido aqui.'] if l =~ /^\s*(?:#|%:|\?\?=)\s*(embed|pragma\s+GCC\s+(?!diagnostic)|line)\b/
  end
  return [1, 'Código em assembly não é permitido aqui.'] if limpo =~ /\b(__asm__|__asm|asm)\b|\bincbin\b|__has_(include|embed)|EM_JS|EM_ASM|emscripten/
  nil
end

def roda(cmd, pasta, env = {})
  saida = +''
  Open3.popen2e({ 'CHAVE' => nil, 'HOME' => pasta, 'TMPDIR' => pasta }.merge(env), *cmd, chdir: pasta, pgroup: true) do |i, o, t|
    i.close
    leitor = Thread.new { saida << o.readpartial(65_536) while saida.bytesize < 400_000 rescue nil }
    unless t.join(TEMPO)
      Process.kill('KILL', -t.pid) rescue nil
      return [false, 'sketch.ino:1:1: error: a compilação passou do tempo limite']
    end
    leitor.join(2)
    [t.value.success?, saida.force_encoding('UTF-8').scrub]
  end
end

def compila_uno(codigo, pasta)
  FileUtils.mkdir_p("#{pasta}/sketch")
  File.write("#{pasta}/sketch/sketch.ino", codigo)
  ok, saida = roda(['arduino-cli', 'compile', '--no-color', '-b', 'arduino:avr:uno', '--warnings', 'none', '--build-path', "#{pasta}/saida", "#{pasta}/sketch"],
                   pasta, 'ARDUINO_BUILD_CACHE_PATH' => ENV['CACHE_ARDUINO'] || '/tmp/cache-arduino', 'ARDUINO_DIRECTORIES_DOWNLOADS' => '/tmp/baixados', 'HOME' => '/tmp')
  return { ok: false, erros: erros_de(saida) } unless ok
  { ok: true, binario: File.read("#{pasta}/saida/sketch.ino.hex"), info: { programa: saida[/uses (\d+) bytes/, 1].to_i, memoria: saida[/use (\d+) bytes/, 1].to_i } }
end

# Como o Arduino, declara as funções antes do uso.
def prototipos(codigo)
  limpo = codigo.gsub(/R"(\w*)\((.*?)\)\1"/m) { '""' + "\n" * $&.count("\n") }.gsub(%r{/\*.*?\*/}m) { "\n" * $&.count("\n") }.gsub(%r{//[^\n]*}, '')
                .gsub(/"(?:\\.|[^"\\\n])*"/, '""').gsub(/'(?:\\.|[^'\\\n])'/, "'x'")
  nivel, fora, primeira = 0, +'', nil
  limpo.each_char { |c| nivel -= 1 if c == '}'; fora << (nivel.zero? || c == "\n" ? c : ' '); nivel += 1 if c == '{' }
  protos = []
  fora.scan(/^[ \t]*(#{TIPO})(\w+)[ \t]*\(([^;{}()]*)\)\s*\{/) do |tipo, nome, args|
    antes = $~.pre_match
    next if %w[if for while switch else return setup loop].include?(nome) || tipo =~ /\b(else|return|new|class)\b/
    primeira ||= antes.count("\n")
    protos << "#{tipo.gsub('IRAM_ATTR', '').strip} #{nome}(#{args.gsub(/=[^,]*/, '').strip});"
  end
  [protos, primeira]
end

def compila_esp(codigo, pasta)
  protos, linha = prototipos(codigo)
  ls = codigo.lines.map(&:chomp)
  linha ||= 0
  fonte = +"#include <Arduino.h>\n#line 1 \"sketch.ino\"\n"
  fonte << ls[0...linha].join("\n") << "\n#{protos.join(' ')}\n#line #{linha + 1} \"sketch.ino\"\n" << ls[linha..].to_a.join("\n") << "\n"
  File.write("#{pasta}/sketch.cpp", fonte)
  ok, saida = roda(['em++', '-O1', '-std=gnu++20', '-fno-exceptions', '-fno-rtti', '-fno-finite-loops', '-w', '-DARDUINO=10819', '-DESP32', '-DARDUINOJSON_ENABLE_ARDUINO_STRING=1', '-DARDUINOJSON_ENABLE_ARDUINO_STREAM=0', '-DARDUINOJSON_ENABLE_ARDUINO_PRINT=0', '-DARDUINOJSON_ENABLE_PROGMEM=0', "-I#{__dir__}/esp32/include", '-I/opt/arduino/user/libraries/ArduinoJson/src',
                    'sketch.cpp', "#{__dir__}/esp32/nucleo.o", '-o', 'saida.js', '-sASYNCIFY', '-sASYNCIFY_STACK_SIZE=65536', '-sMODULARIZE', '-sEXPORT_NAME=FaiscaESP',
                    '-sENVIRONMENT=worker,node', '-sSINGLE_FILE', '-sALLOW_MEMORY_GROWTH', '-sEXPORTED_FUNCTIONS=_main,_malloc,_free'], pasta, 'EM_FROZEN_CACHE' => '1')
  return { ok: false, erros: erros_de(saida) } unless ok
  bin = File.read("#{pasta}/saida.js", encoding: 'UTF-8').gsub("\0") { '\\x00' } # o Postgres não guarda byte nulo em texto
  { ok: true, binario: bin, info: { programa: bin.bytesize } }
end

def compila(pedido)
  codigo = pedido['codigo'].to_s
  return { ok: false, erros: [{ linha: 1, mensagem: 'O código passou de 64 KB.' }] } if codigo.bytesize > LIMITE
  esp = pedido['placa'].to_s.include?('esp32')
  if (p = proibido(codigo, esp ? CABECALHOS_ESP : CABECALHOS_UNO))
    return { ok: false, erros: [{ linha: p[0], coluna: 0, mensagem: p[1], tecnica: 'bloqueado pela lista aprovada' }] }
  end
  VAGAS << 1
  begin
    Dir.mktmpdir('job') { |d| esp ? compila_esp(codigo, d) : compila_uno(codigo, d) }
  ensure
    VAGAS.pop
  end
end

if $PROGRAM_NAME == __FILE__
  Thread.new { compila('placa' => 'arduino:avr:uno', 'codigo' => "void setup(){}\nvoid loop(){}") } # aquece o cache do núcleo
  s = WEBrick::HTTPServer.new(Port: (ENV['PORT'] || 7070).to_i, AccessLog: [], Logger: WEBrick::Log.new($stderr, WEBrick::Log::WARN))
  s.mount_proc('/saude') { |_, r| r.body = 'ok' }
  livre = lambda do |q, r|
    next true if CHAVE.empty? || OpenSSL.secure_compare(q['X-Chave'].to_s, CHAVE)
    r.status = 403
    false
  end
  s.mount_proc('/compilar') do |q, r|
    next unless livre[q, r]
    t = Time.now
    res = begin
      compila(JSON.parse(q.body))
    rescue StandardError => e
      warn e.full_message
      { ok: false, erros: [{ linha: 1, mensagem: 'O compilador falhou. Tente de novo.', tecnica: e.class.to_s }] }
    end
    r['Content-Type'] = 'application/json'
    r.body = JSON.generate(res.merge(ms: ((Time.now - t) * 1000).round))
  end
  # Só para o modo prova: roda Python puro, com pouco tempo e memória, na mesma caixa sem rede.
  s.mount_proc('/python') do |q, r|
    next unless livre[q, r]
    codigo = JSON.parse(q.body)['codigo'].to_s
    VAGAS << 1
    begin
      saida = Dir.mktmpdir('py') do |d|
        File.write("#{d}/a.py", codigo)
        _, t = roda(['bash', '-c', 'ulimit -t 8 -v 600000 -f 2000; exec /usr/local/bin/semrede python3 -I a.py'], d)
        t
      end
      r['Content-Type'] = 'application/json'
      r.body = JSON.generate(saida: saida[0, 100_000])
    ensure
      VAGAS.pop
    end
  end
  trap('TERM') { s.shutdown }
  s.start
end
