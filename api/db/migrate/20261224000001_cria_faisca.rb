class CriaFaisca < ActiveRecord::Migration[8.1]
  def change
    create_table :usuarios do |t|
      t.string :apelido, null: false
      t.string :login, null: false, index: { unique: true }
      t.string :password_digest, null: false
      t.string :papel, null: false, default: "aluno"
      t.string :faixa_etaria
      t.string :email
      t.jsonb :preferencias, null: false, default: {}
      t.timestamps
      t.check_constraint "papel in ('aluno','responsavel','professor')", name: "papel_valido"
    end
    create_table :sessoes do |t|
      t.references :usuario, null: false, foreign_key: { on_delete: :cascade }
      t.string :resumo, null: false, index: { unique: true }
      t.datetime :expira_em, null: false
      t.timestamps
    end
    create_table :vinculos do |t|
      t.references :aluno, null: false, foreign_key: { to_table: :usuarios, on_delete: :cascade }, index: { unique: true }
      t.references :responsavel, foreign_key: { to_table: :usuarios, on_delete: :cascade }
      t.string :codigo, null: false, index: { unique: true }
      t.datetime :consentido_em
      t.string :versao_do_termo
      t.timestamps
    end
    create_table :turmas do |t|
      t.string :nome, null: false
      t.string :codigo_entrada, null: false, index: { unique: true }
      t.references :professor, null: false, foreign_key: { to_table: :usuarios, on_delete: :cascade }
      t.text :recado
      t.datetime :recado_em
      t.timestamps
    end
    create_table :matriculas do |t|
      t.references :turma, null: false, foreign_key: { on_delete: :cascade }
      t.references :aluno, null: false, foreign_key: { to_table: :usuarios, on_delete: :cascade }
      t.string :situacao, null: false, default: "ativa"
      t.timestamps
      t.index %i[turma_id aluno_id], unique: true
    end
    create_table :blocos do |t|
      t.integer :numero, null: false, index: { unique: true }
      t.string :titulo, null: false
      t.string :trilha, null: false
      t.text :texto
    end
    create_table :missoes, id: :string do |t|
      t.string :trilha, null: false
      t.references :bloco, null: false, foreign_key: true
      t.integer :ordem, null: false, index: { unique: true }
      t.string :titulo, null: false
      t.jsonb :conteudo, null: false, default: {}
      t.string :versao, null: false
      t.timestamps
    end
    create_table :questoes, id: :string do |t|
      t.references :missao, type: :string, null: false, foreign_key: { on_delete: :cascade }
      t.string :tipo, null: false
      t.text :enunciado, null: false
      t.jsonb :dados, null: false, default: {}
      t.check_constraint "tipo in ('codigo','marcar_x')", name: "tipo_valido"
    end
    create_table :liberacoes do |t|
      t.references :turma, null: false, foreign_key: { on_delete: :cascade }
      t.references :missao, type: :string, null: false, foreign_key: { on_delete: :cascade }
      t.index %i[turma_id missao_id], unique: true
      t.datetime :created_at, null: false
    end
    create_table :listas do |t|
      t.references :turma, null: false, foreign_key: { on_delete: :cascade }
      t.string :titulo, null: false
      t.string :missoes, array: true, null: false, default: []
      t.date :prazo
      t.boolean :prova, null: false, default: false
      t.timestamps
    end
    create_table :respostas do |t|
      t.references :usuario, null: false, foreign_key: { on_delete: :cascade }
      t.references :questao, type: :string, null: false, foreign_key: { on_delete: :cascade }
      t.integer :nota, null: false
      t.integer :tentativa, null: false, default: 1
      t.jsonb :dados, null: false, default: {}
      t.string :chave
      t.references :lista, foreign_key: { on_delete: :nullify }
      t.datetime :respondida_em, null: false
      t.index %i[usuario_id questao_id]
      t.index %i[usuario_id chave], unique: true
      t.check_constraint "nota between 0 and 100", name: "nota_valida"
    end
    create_table :revisoes do |t|
      t.references :usuario, null: false, foreign_key: { on_delete: :cascade }
      t.references :questao, type: :string, null: false, foreign_key: { on_delete: :cascade }
      t.date :proxima_data, null: false
      t.integer :intervalo_dias, null: false, default: 1
      t.index %i[usuario_id questao_id], unique: true
    end
    create_table :projetos do |t|
      t.references :usuario, null: false, foreign_key: { on_delete: :cascade }
      t.string :nome, null: false
      t.string :missao_id
      t.string :linguagem, null: false
      t.string :placa
      t.text :codigo, null: false, default: ""
      t.jsonb :circuito, null: false, default: {}
      t.integer :versao, null: false, default: 1
      t.timestamps
    end
    create_table :compilacoes do |t|
      t.string :resumo, null: false, index: { unique: true }
      t.string :placa, null: false
      t.string :situacao, null: false, default: "fila"
      t.text :codigo, null: false
      t.text :binario
      t.jsonb :erros, null: false, default: []
      t.jsonb :info, null: false, default: {}
      t.integer :ms
      t.timestamps
    end
    create_table :acessos do |t| # registro de quando um professor vê dados de alunos
      t.references :professor, null: false, foreign_key: { to_table: :usuarios, on_delete: :cascade }
      t.references :turma, foreign_key: { on_delete: :cascade }
      t.string :acao, null: false
      t.datetime :created_at, null: false
    end
  end
end
