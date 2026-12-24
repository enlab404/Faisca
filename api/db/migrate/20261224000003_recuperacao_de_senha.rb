class RecuperacaoDeSenha < ActiveRecord::Migration[8.1]
  def change
    create_table :recuperacoes do |t| # só o resumo do link fica guardado, como nas sessões
      t.references :usuario, null: false, foreign_key: { on_delete: :cascade }
      t.string :resumo, null: false, index: { unique: true }
      t.datetime :expira_em, null: false
      t.datetime :created_at, null: false
    end
    add_index :usuarios, "lower(email)", name: "index_usuarios_on_email"
  end
end
