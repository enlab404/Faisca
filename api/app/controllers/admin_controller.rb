# Painel de conteúdos: só contas marcadas como administrador (bin/rails "conta:administrador[login]").
class AdminController < ApplicationController
  before_action :exige_conta, :exige_admin

  def conteudos
    feitas = Resposta.joins(:questao).group("questoes.missao_id").distinct.count(:usuario_id)
    ms = Missao.em_ordem.includes(:questoes).group_by(&:bloco_id)
    render json: Bloco.order(:numero).map { |b| b.as_json.merge(missoes: ms.fetch(b.id, []).map { |m| resumo(m).merge(alunos: feitas[m.id].to_i) }) }
  end

  def criar_bloco
    b = Bloco.transaction { Bloco.create!(titulo: params[:titulo], texto: params[:texto].to_s.strip.first(400), trilha: params[:trilha], numero: Bloco.maximum(:numero).to_i + 1, editado: true) }
    render json: b, status: :created
  end

  def mudar_bloco
    bloco.update!(titulo: params[:titulo], texto: params[:texto].to_s.strip.first(400), editado: true)
    render json: bloco
  end

  def apagar_bloco
    return recusa("Este módulo ainda tem missões. Apague ou mova as missões antes.") if bloco.missoes.exists?
    bloco.destroy!
    head :no_content
  end

  def missao = render(json: ficha(achada))

  def criar_missao
    d = dados
    if d["copiar_de"].present?
      de = Missao.find(d["copiar_de"])
      d = ficha(de).as_json.merge(d.slice("titulo", "bloco_id"))
      return recusa("A cópia precisa ficar na mesma trilha da missão original.") if Bloco.find(d["bloco_id"]).trilha != de.trilha
    end
    m = Missao.new(publicada: false, do_painel: true)
    m.conteudo = { "figuras" => de.conteudo["figuras"], "campos" => de.conteudo["campos"] } if de
    render json: ficha(MontaMissao.new(m, d).salva!), status: :created
  end

  def mudar_missao
    d = dados
    return recusa("A missão não pode mudar de trilha.") if d["bloco_id"].present? && Bloco.find(d["bloco_id"]).trilha != achada.trilha
    # Duas pessoas editando: a segunda é avisada em vez de apagar o trabalho da primeira.
    return render(json: { erro: "Esta missão mudou em outra janela. Recarregue antes de salvar." }, status: :conflict) if d["versao"].present? && d["versao"] != achada.versao
    render json: ficha(MontaMissao.new(achada, d).salva!)
  end

  def publicar
    quer = params[:publicada] == true
    faltas = MontaMissao.faltas(achada)
    return recusa("Falta para publicar: #{faltas.join(', ')}.") if quer && faltas.any?
    achada.update!(publicada: quer)
    render json: ficha(achada)
  end

  def mover
    passo = params[:passo].to_i
    Missao.transaction do
      ms = achada.bloco.missoes.lock.order(:ordem, :id).to_a
      i = ms.index(achada)
      j = i + (passo.positive? ? 1 : -1)
      if j.between?(0, ms.size - 1)
        ms[i], ms[j] = ms[j], ms[i]
        ms.map(&:ordem).sort.then { |os| ms.each_with_index { |m, k| m.update!(ordem: os[k]) } }
      end
    end
    head :no_content
  end

  def apagar_missao
    return recusa("As missões da apostila não podem ser apagadas. Você pode ocultar.") unless achada.do_painel
    return recusa("Alunos já responderam esta missão. Oculte em vez de apagar, para não perder as notas.") if Resposta.joins(:questao).exists?(questoes: { missao_id: achada.id })
    return recusa("Esta missão está em uma lista de turma. Oculte em vez de apagar.") if Lista.where("? = any(missoes)", achada.id).exists?
    achada.destroy!
    head :no_content
  end

  ASSINATURAS = { "image/png" => "\x89PNG\r\n\x1A\n".b, "image/jpeg" => "\xFF\xD8\xFF".b }.freeze
  EXTENSOES = { "image/png" => "png", "image/jpeg" => "jpg", "image/webp" => "webp" }.freeze
  def criar_figura
    b = Base64.strict_decode64(params[:dados].to_s)
    return recusa("A imagem passou de 1 MB. Use uma menor.") if b.bytesize > 1.megabyte
    tipo = ASSINATURAS.find { |_, s| b.start_with?(s) }&.first || ("image/webp" if b[0, 4] == "RIFF" && b[8, 4] == "WEBP")
    return recusa("Use uma imagem PNG, JPG ou WebP.") unless tipo
    f = Figura.create!(nome: "N_#{SecureRandom.hex(8)}.#{EXTENSOES[tipo]}", tipo:, dados: b)
    render json: { nome: f.nome }, status: :created
  rescue ArgumentError
    recusa("Não consegui ler a imagem.")
  end

  private

  def exige_admin
    nega("Só quem administra o Faísca pode mudar os conteúdos.") unless performed? || eu.administrador?
  end
  def recusa(msg) = render(json: { erro: msg }, status: :unprocessable_entity)
  def bloco = @bloco ||= Bloco.find(params[:id])
  def achada = @achada ||= Missao.find(params[:id])
  def dados = params.to_unsafe_h.except("controller", "action", "format", "id", "admin")
  def resumo(m) = { id: m.id, titulo: m.titulo, placa: m.conteudo["placa"], publicada: m.publicada, do_painel: m.do_painel, editada: m.editada, faltas: MontaMissao.faltas(m).size }

  def ficha(m)
    q = m.questoes.index_by(&:tipo)
    m.conteudo.except("linguagem", "circuito_desafio", "campos").merge(id: m.id, titulo: m.titulo, versao: m.versao, trilha: m.trilha, bloco_id: m.bloco_id, publicada: m.publicada, do_painel: m.do_painel, editada: m.editada, faltas: MontaMissao.faltas(m),
      solucao: q["codigo"]&.dados&.dig("solucao").to_s, confere: q["codigo"]&.dados&.dig("confere"), pergunta: q["marcar_x"]&.enunciado, alternativas: q["marcar_x"]&.dados&.dig("alternativas") || [], porque: q["marcar_x"]&.dados&.dig("porque"))
  end
end
