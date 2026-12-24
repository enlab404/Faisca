# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_12_24_000003) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"

  create_table "acessos", force: :cascade do |t|
    t.bigint "professor_id", null: false
    t.bigint "turma_id"
    t.string "acao", null: false
    t.datetime "created_at", null: false
    t.index ["professor_id"], name: "index_acessos_on_professor_id"
    t.index ["turma_id"], name: "index_acessos_on_turma_id"
  end

  create_table "blocos", force: :cascade do |t|
    t.integer "numero", null: false
    t.string "titulo", null: false
    t.string "trilha", null: false
    t.text "texto"
    t.boolean "editado", default: false, null: false
    t.index ["numero"], name: "index_blocos_on_numero", unique: true
  end

  create_table "compilacoes", force: :cascade do |t|
    t.string "resumo", null: false
    t.string "placa", null: false
    t.string "situacao", default: "fila", null: false
    t.text "codigo", null: false
    t.text "binario"
    t.jsonb "erros", default: [], null: false
    t.jsonb "info", default: {}, null: false
    t.integer "ms"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["resumo"], name: "index_compilacoes_on_resumo", unique: true
  end

  create_table "contadores", force: :cascade do |t|
    t.string "nome", null: false
    t.integer "valor", default: 0, null: false
    t.index ["nome"], name: "index_contadores_on_nome", unique: true
  end

  create_table "figuras", force: :cascade do |t|
    t.string "nome", null: false
    t.string "tipo", null: false
    t.binary "dados", null: false
    t.datetime "created_at", null: false
    t.index ["nome"], name: "index_figuras_on_nome", unique: true
  end

  create_table "liberacoes", force: :cascade do |t|
    t.bigint "turma_id", null: false
    t.string "missao_id", null: false
    t.datetime "created_at", null: false
    t.index ["missao_id"], name: "index_liberacoes_on_missao_id"
    t.index ["turma_id", "missao_id"], name: "index_liberacoes_on_turma_id_and_missao_id", unique: true
    t.index ["turma_id"], name: "index_liberacoes_on_turma_id"
  end

  create_table "listas", force: :cascade do |t|
    t.bigint "turma_id", null: false
    t.string "titulo", null: false
    t.string "missoes", default: [], null: false, array: true
    t.date "prazo"
    t.boolean "prova", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["turma_id"], name: "index_listas_on_turma_id"
  end

  create_table "matriculas", force: :cascade do |t|
    t.bigint "turma_id", null: false
    t.bigint "aluno_id", null: false
    t.string "situacao", default: "ativa", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["aluno_id"], name: "index_matriculas_on_aluno_id"
    t.index ["turma_id", "aluno_id"], name: "index_matriculas_on_turma_id_and_aluno_id", unique: true
    t.index ["turma_id"], name: "index_matriculas_on_turma_id"
  end

  create_table "missoes", id: :string, force: :cascade do |t|
    t.string "trilha", null: false
    t.bigint "bloco_id", null: false
    t.integer "ordem", null: false
    t.string "titulo", null: false
    t.jsonb "conteudo", default: {}, null: false
    t.string "versao", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.boolean "publicada", default: true, null: false
    t.boolean "do_painel", default: false, null: false
    t.boolean "editada", default: false, null: false
    t.index ["bloco_id"], name: "index_missoes_on_bloco_id"
    t.index ["ordem"], name: "index_missoes_on_ordem"
  end

  create_table "projetos", force: :cascade do |t|
    t.bigint "usuario_id", null: false
    t.string "nome", null: false
    t.string "missao_id"
    t.string "linguagem", null: false
    t.string "placa"
    t.text "codigo", default: "", null: false
    t.jsonb "circuito", default: {}, null: false
    t.integer "versao", default: 1, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["usuario_id"], name: "index_projetos_on_usuario_id"
  end

  create_table "questoes", id: :string, force: :cascade do |t|
    t.string "missao_id", null: false
    t.string "tipo", null: false
    t.text "enunciado", null: false
    t.jsonb "dados", default: {}, null: false
    t.index ["missao_id"], name: "index_questoes_on_missao_id"
    t.check_constraint "tipo::text = ANY (ARRAY['codigo'::character varying::text, 'marcar_x'::character varying::text])", name: "tipo_valido"
  end

  create_table "recuperacoes", force: :cascade do |t|
    t.bigint "usuario_id", null: false
    t.string "resumo", null: false
    t.datetime "expira_em", null: false
    t.datetime "created_at", null: false
    t.index ["resumo"], name: "index_recuperacoes_on_resumo", unique: true
    t.index ["usuario_id"], name: "index_recuperacoes_on_usuario_id"
  end

  create_table "respostas", force: :cascade do |t|
    t.bigint "usuario_id", null: false
    t.string "questao_id", null: false
    t.integer "nota", null: false
    t.integer "tentativa", default: 1, null: false
    t.jsonb "dados", default: {}, null: false
    t.string "chave"
    t.bigint "lista_id"
    t.datetime "respondida_em", null: false
    t.index ["lista_id"], name: "index_respostas_on_lista_id"
    t.index ["questao_id"], name: "index_respostas_on_questao_id"
    t.index ["usuario_id", "chave"], name: "index_respostas_on_usuario_id_and_chave", unique: true
    t.index ["usuario_id", "questao_id"], name: "index_respostas_on_usuario_id_and_questao_id"
    t.index ["usuario_id"], name: "index_respostas_on_usuario_id"
    t.check_constraint "nota >= 0 AND nota <= 100", name: "nota_valida"
  end

  create_table "revisoes", force: :cascade do |t|
    t.bigint "usuario_id", null: false
    t.string "questao_id", null: false
    t.date "proxima_data", null: false
    t.integer "intervalo_dias", default: 1, null: false
    t.index ["questao_id"], name: "index_revisoes_on_questao_id"
    t.index ["usuario_id", "questao_id"], name: "index_revisoes_on_usuario_id_and_questao_id", unique: true
    t.index ["usuario_id"], name: "index_revisoes_on_usuario_id"
  end

  create_table "sessoes", force: :cascade do |t|
    t.bigint "usuario_id", null: false
    t.string "resumo", null: false
    t.datetime "expira_em", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["resumo"], name: "index_sessoes_on_resumo", unique: true
    t.index ["usuario_id"], name: "index_sessoes_on_usuario_id"
  end

  create_table "turmas", force: :cascade do |t|
    t.string "nome", null: false
    t.string "codigo_entrada", null: false
    t.bigint "professor_id", null: false
    t.text "recado"
    t.datetime "recado_em"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["codigo_entrada"], name: "index_turmas_on_codigo_entrada", unique: true
    t.index ["professor_id"], name: "index_turmas_on_professor_id"
  end

  create_table "usuarios", force: :cascade do |t|
    t.string "apelido", null: false
    t.string "login", null: false
    t.string "password_digest", null: false
    t.string "papel", default: "aluno", null: false
    t.string "faixa_etaria"
    t.string "email"
    t.jsonb "preferencias", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.boolean "administrador", default: false, null: false
    t.index "lower((email)::text)", name: "index_usuarios_on_email"
    t.index ["login"], name: "index_usuarios_on_login", unique: true
    t.check_constraint "papel::text = ANY (ARRAY['aluno'::character varying::text, 'responsavel'::character varying::text, 'professor'::character varying::text])", name: "papel_valido"
  end

  create_table "vinculos", force: :cascade do |t|
    t.bigint "aluno_id", null: false
    t.bigint "responsavel_id"
    t.string "codigo", null: false
    t.datetime "consentido_em"
    t.string "versao_do_termo"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["aluno_id"], name: "index_vinculos_on_aluno_id", unique: true
    t.index ["codigo"], name: "index_vinculos_on_codigo", unique: true
    t.index ["responsavel_id"], name: "index_vinculos_on_responsavel_id"
  end

  add_foreign_key "acessos", "turmas", on_delete: :cascade
  add_foreign_key "acessos", "usuarios", column: "professor_id", on_delete: :cascade
  add_foreign_key "liberacoes", "missoes", on_delete: :cascade
  add_foreign_key "liberacoes", "turmas", on_delete: :cascade
  add_foreign_key "listas", "turmas", on_delete: :cascade
  add_foreign_key "matriculas", "turmas", on_delete: :cascade
  add_foreign_key "matriculas", "usuarios", column: "aluno_id", on_delete: :cascade
  add_foreign_key "missoes", "blocos"
  add_foreign_key "projetos", "usuarios", on_delete: :cascade
  add_foreign_key "questoes", "missoes", on_delete: :cascade
  add_foreign_key "recuperacoes", "usuarios", on_delete: :cascade
  add_foreign_key "respostas", "listas", on_delete: :nullify
  add_foreign_key "respostas", "questoes", on_delete: :cascade
  add_foreign_key "respostas", "usuarios", on_delete: :cascade
  add_foreign_key "revisoes", "questoes", on_delete: :cascade
  add_foreign_key "revisoes", "usuarios", on_delete: :cascade
  add_foreign_key "sessoes", "usuarios", on_delete: :cascade
  add_foreign_key "turmas", "usuarios", column: "professor_id", on_delete: :cascade
  add_foreign_key "vinculos", "usuarios", column: "aluno_id", on_delete: :cascade
  add_foreign_key "vinculos", "usuarios", column: "responsavel_id", on_delete: :cascade
end
