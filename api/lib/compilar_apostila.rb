# Compila os 100 sketches da apostila e guarda os binários em tmp/bins. Uso: ruby lib/tasks/compilar_apostila.rb
require 'json'; require 'net/http'; require 'fileutils'
ms = JSON.parse(File.read("#{ENV.fetch('CONTEUDO', '/conteudo')}/missoes_base.json"))['missoes'].select { |m| m['id'].start_with?('A') && (ARGV.empty? || ARGV.include?(m['id']) || (ARGV[0] == 'esp' && m['id'][1..].to_i > 60)) }
FileUtils.mkdir_p('tmp/bins'); fila = Queue.new; ms.each { |m| fila << m }; falhas = Queue.new; tempos = Queue.new
3.times.map { Thread.new { while (m = fila.pop(true) rescue nil)
  placa = m['codigo'].match?(/WiFi|ledc|Preferences|LittleFS|esp_|xTask|hw_timer|touchRead|dacWrite|MilliVolts|Bluetooth|BLE|ESP\.|Serial\.printf|115200/) || m['id'][1..].to_i > 60 ? 'esp32:esp32:esp32' : 'arduino:avr:uno'
  r = Net::HTTP.start('compilador', 7070, read_timeout: 120) { |h| h.post('/compilar', { placa:, codigo: m['codigo'] }.to_json) }; d = JSON.parse(r.body)
  d['ok'] ? File.write("tmp/bins/#{m['id']}.#{placa[/esp/] ? 'js' : 'hex'}", d['binario']) : falhas << "#{m['id']} #{d['erros'].first(2)}"; tempos << [placa[/esp|uno/], d['ms']]
end } }.each(&:join)
t = Array.new(tempos.size) { tempos.pop }.group_by(&:first).transform_values { |v| s = v.map(&:last).sort; "n=#{s.size} mediana=#{s[s.size / 2]}ms p95=#{s[(s.size * 0.95).to_i]}ms" }
puts t; puts falhas.size.zero? ? 'todos compilaram' : Array.new(falhas.size) { falhas.pop }
