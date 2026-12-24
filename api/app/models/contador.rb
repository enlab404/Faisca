class Contador < ApplicationRecord
  self.table_name = "contadores"
  def self.proximo(nome)
    c = create_or_find_by!(nome:)
    c.with_lock { c.update!(valor: c.valor + 1) }
    c.valor
  end
end
