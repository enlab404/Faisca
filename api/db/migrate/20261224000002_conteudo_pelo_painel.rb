class ConteudoPeloPainel < ActiveRecord::Migration[8.1]
  def change
    add_column :usuarios, :administrador, :boolean, null: false, default: false
    add_column :blocos, :editado, :boolean, null: false, default: false # mudado pelo painel: a importação da apostila não mexe
    change_table :missoes, bulk: true do |t|
      t.boolean :publicada, null: false, default: true
      t.boolean :do_painel, null: false, default: false
      t.boolean :editada, null: false, default: false
    end
    remove_index :missoes, :ordem, unique: true
    add_index :missoes, :ordem
    create_table :figuras do |t|
      t.string :nome, null: false, index: { unique: true }
      t.string :tipo, null: false
      t.binary :dados, null: false
      t.datetime :created_at, null: false
    end
    create_table :contadores do |t| # números já usados não voltam, para uma missão nova não herdar o progresso de uma apagada
      t.string :nome, null: false, index: { unique: true }
      t.integer :valor, null: false, default: 0
    end
  end
end
