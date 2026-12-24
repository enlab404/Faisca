Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  scope :api, defaults: { format: :json } do
    get "blocos", to: "missoes#blocos"
    resources :missoes, only: %i[index show]
    get "figuras/:nome", to: "missoes#figura", constraints: { nome: /[A-Za-z0-9_]+\.(?:png|jpg|webp)/ }

    scope :admin do
      get "conteudos", to: "admin#conteudos"
      post "blocos", to: "admin#criar_bloco"
      patch "blocos/:id", to: "admin#mudar_bloco"
      delete "blocos/:id", to: "admin#apagar_bloco"
      post "missoes", to: "admin#criar_missao"
      get "missoes/:id", to: "admin#missao"
      patch "missoes/:id", to: "admin#mudar_missao"
      delete "missoes/:id", to: "admin#apagar_missao"
      post "missoes/:id/publicar", to: "admin#publicar"
      post "missoes/:id/mover", to: "admin#mover"
      post "figuras", to: "admin#criar_figura"
    end

    post "compilar", to: "compilacoes#create"
    get "compilar/:tarefa", to: "compilacoes#show"

    get "cadastro", to: "contas#cadastro"
    post "conta", to: "contas#create"
    post "entrar", to: "contas#entrar"
    delete "sair", to: "contas#sair"
    post "recuperar-senha", to: "senhas#recuperar"
    post "nova-senha", to: "senhas#nova"
    get "eu", to: "contas#show"
    patch "eu", to: "contas#update"
    get "meus-dados", to: "contas#exportar"
    delete "minha-conta", to: "contas#destroy"

    post "vinculo", to: "vinculos#create"
    get "vinculo/:codigo", to: "vinculos#show"
    post "vinculo/:codigo/autorizar", to: "vinculos#autorizar"
    delete "vinculos/:id", to: "vinculos#destroy"
    post "vinculos/:id/senha", to: "senhas#do_dependente"
    get "dependentes", to: "vinculos#dependentes"

    get "progresso", to: "respostas#progresso"
    post "respostas", to: "respostas#create"
    post "prova/corrigir", to: "respostas#prova"
    get "revisao/hoje", to: "respostas#revisao"

    resources :projetos, only: %i[index show create update destroy]

    resources :turmas, only: %i[index show create destroy] do
      get :avanco, on: :member
      post :entrar, on: :collection
      post :recado, on: :member
      post :liberar, on: :member
      post :listas, on: :member
      delete "listas/:lista_id", to: "turmas#apagar_lista", on: :member
      delete "alunos/:aluno_id", to: "turmas#remover_aluno", on: :member
      delete :sair, on: :member
    end
  end
end
