# Limites por aluno (ou por aparelho, sem conta).
class Rack::Attack
  cache.store = ActiveSupport::Cache::MemoryStore.new
  quem = ->(r) { r.get_header("HTTP_AUTHORIZATION").presence&.then { |t| Digest::SHA256.hexdigest(t) } || r.get_header("HTTP_X_REAL_IP") || r.ip }
  throttle("compilar", limit: 10, period: 60) { |r| quem.(r) if r.post? && r.path == "/api/compilar" }
  throttle("entrar", limit: 10, period: 60) { |r| r.get_header("HTTP_X_REAL_IP") || r.ip if r.post? && r.path == "/api/entrar" }
  throttle("senha", limit: 10, period: 600) { |r| r.get_header("HTTP_X_REAL_IP") || r.ip if r.post? && %w[/api/recuperar-senha /api/nova-senha].include?(r.path) }
  throttle("criar conta", limit: 40, period: 600) { |r| r.get_header("HTTP_X_REAL_IP") || r.ip if r.post? && r.path == "/api/conta" }
  self.throttled_responder = ->(_) { [429, { "content-type" => "application/json" }, [{ erro: "Muitos pedidos seguidos. Espere um pouco e tente de novo." }.to_json]] }
  self.enabled = !Rails.env.test?
end
