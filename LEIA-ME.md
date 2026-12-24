# Faísca

Plataforma para aprender robótica (Arduino Uno e ESP32), Python até machine learning e educação financeira, com as 200 missões da apostila e mais 56 de orientação a objetos, algoritmos e estruturas de dados.

## Ligar

```bash
./iniciar.sh
```

Abre em http://localhost:4300. Para desligar: `./iniciar.sh parar` (os dados ficam).

Precisa do Docker Desktop e, para remontar o site, do Node.js 22 ou mais novo.

O site atende só este computador. Para abrir no celular pela mesma rede Wi-Fi, use `ENDERECO=0.0.0.0 ./iniciar.sh` e acesse pelo IP do computador. Antes, troque ou apague as contas de demonstração. Fora do `localhost`, instalar como aplicativo, usar sem internet e enviar à placa pedem HTTPS.

## Contas para experimentar

`admin` (administra os conteúdos), `professora`, `responsavel`, `aluna`, `davi` e `rafa`. A senha é a `SENHA_DEMO` do arquivo `.env`, que o `./iniciar.sh` cria. Só existem no modo de desenvolvimento; apague-as antes de abrir o sistema para outras pessoas. Também dá para usar tudo sem conta.

## Partes

| Pasta | O que é |
| --- | --- |
| `web/` | Site em Angular. Simuladores em `src/app/sim`, desenho do circuito em `src/app/circuito`, telas em `src/app/paginas` |
| `api/` | API em Ruby on Rails |
| `compilador/` | Traduz C++ para a placa, em contêiner sem internet e só leitura |
| `conteudo/` | Missões, circuitos, regras de correção e soluções |
| `ferramentas/` | Extração da apostila e testes |

O Postgres 16 roda na sua máquina em `127.0.0.1:5450` (banco e usuário `faisca`). Para trocar a senha padrão, crie um `.env` com `SENHA_BANCO=...` antes da primeira vez.

## Criar conteúdo novo

Entre com uma conta de administrador e abra **Conteúdos** no menu. Dá para criar módulos e missões, copiar uma missão pronta, montar o circuito, enviar imagens, testar a correção e publicar. Tudo começa como rascunho.

Para dar esse acesso a outra conta de adulto (com `nao` no fim, tira):

```bash
docker compose exec api bin/rails "conta:administrador[login]"
```

O que é feito no painel fica no Postgres, então entra na cópia de segurança do banco. Para voltar uma missão da apostila ao texto original:

```bash
docker compose exec -e RESTAURAR=A01 api bin/rails conteudo:importar
```

## Objetos, algoritmos e estruturas de dados

São cinco módulos escritos em YAML: `conteudo/algoritmos.yml` e `estruturas.yml` (Python), `conteudo/objetos_pilares.yml` e `objetos_projeto.yml` (Python) e `objetos_placa.yml` (C++ no Uno). Depois de mudar um programa em Python, refaça as saídas esperadas e importe:

```bash
docker compose exec -T api bin/rails conteudo:saidas > /tmp/saidas.json && mv /tmp/saidas.json conteudo/modulos_saidas.json
```

```bash
docker compose exec api bin/rails conteudo:importar
```

O teste automático de cada desafio em C++ fica em `web/src/app/sim/verifica.ts`.

## Mudar a apostila pelos arquivos

Edite os arquivos de `conteudo/` e publique, sem perder o progresso de ninguém:

```bash
docker compose exec api bin/rails conteudo:importar
```

## Recuperar a senha

- **Adultos:** em Entrar, "Esqueci minha senha" envia um link que vale 1 hora e funciona uma vez. O e-mail é obrigatório para o responsável e opcional para professor e aluno adulto (página Eu).
- **Menores de 18 anos:** não têm e-mail. O responsável que autorizou cria a senha nova na página Família.
- **Quem não tem e-mail:** confirme quem é a pessoa e gere um link com `docker compose exec api bin/rails "senha:link[nome.de.usuario]"`.

Sem um provedor de e-mail, nada é enviado: cada mensagem vira um arquivo em `api/tmp/emails`. Para enviar de verdade, coloque no arquivo `.env` desta pasta `SMTP_SERVIDOR`, `SMTP_PORTA`, `SMTP_USUARIO`, `SMTP_SENHA`, `EMAIL_REMETENTE` e `SITE` (o endereço público, usado no link) e rode `./iniciar.sh`.

## Publicar no Render

O arquivo `render.yaml` descreve tudo: site e API (`Dockerfile`), compilador (`compilador/Dockerfile`) e banco. No Render: **New > Blueprint**, escolha este repositório e preencha:

- `CONVITE`: o código que você passa a quem pode criar conta. Sem ele, ninguém cria conta. Para abrir a todos, crie a variável `CADASTRO` com o valor `aberto`.
- `ADMIN_LOGIN`: o nome de usuário da sua conta. Crie uma conta de **professor** com esse nome, saia e entre de novo: ela passa a administrar os conteúdos.

No plano grátis o site dorme após 15 minutos parado, um código alterado leva cerca de 1 minuto para compilar e **o banco vence em 30 dias**. Os programas originais das missões vão prontos em `conteudo/compilados.json.gz`; se mudar o código de uma missão ou o compilador, refaça com `docker compose exec -T api bin/rails conteudo:compila > conteudo/compilados.json.gz`.

## Apresentação e textos legais

A página de apresentação abre em `/` para quem ainda não tem progresso, e sempre em `/apresentacao`. Os rascunhos ficam em `/privacidade` e `/termos`; veja [JURIDICO.md](JURIDICO.md) antes de publicar.

## Testes

Com o sistema ligado. Rode um por vez; os de tela pesam. Os de `testar_robotica` usam os programas já traduzidos em `api/tmp/bins`; para recriar: `docker compose exec api ruby lib/compilar_apostila.rb`.

| Comando | O que confere |
| --- | --- |
| `docker compose exec -e RAILS_ENV=test -e DATABASE_URL=postgres://faisca:faisca_local@banco:5432/faisca_teste api bin/rails test` | API |
| `node ferramentas/testar_robotica.mjs uno` | Comportamento dos 60 projetos do Uno |
| `node ferramentas/testar_robotica.mjs esp` | Comportamento dos 40 projetos do ESP32 |
| `node ferramentas/testar_desafios.mjs` | Verificação automática dos desafios de robótica |
| `node ferramentas/testar_correcao_python.mjs` | Correção dos desafios de Python |
| `node ferramentas/testar_estudio.mjs` | Estúdio de modelos e código C++ exportado |
| `node ferramentas/testar_envio.mjs` | Envio à placa, com uma placa simulada |
| `node ferramentas/testar_telas.mjs` | Telas no navegador, offline e acessibilidade |
