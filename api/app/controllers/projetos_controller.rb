class ProjetosController < ApplicationController
  before_action :exige_conta, :exige_autorizacao
  def index = render(json: eu.projetos.order(updated_at: :desc).as_json(only: %i[id nome missao_id linguagem placa versao updated_at]))
  def show = render(json: projeto)

  def create
    nega("Você chegou ao limite de 200 projetos. Apague um antigo para criar outro.") if eu.projetos.count >= 200
    render json: eu.projetos.create!(campos), status: :created
  end

  # Se outro aparelho salvou antes, devolve as duas versões para o aluno escolher.
  def update
    p = projeto
    p.with_lock do
      return render(json: { erro: "Este projeto mudou em outro aparelho.", atual: p }, status: :conflict) if params[:versao].to_i != p.versao && params[:forcar] != true
      p.update!(campos.merge(versao: p.versao + 1))
    end
    render json: p
  end

  def destroy
    projeto.destroy!
    head :no_content
  end

  private

  def projeto = @projeto ||= eu.projetos.find(params[:id])
  def campos
    d = params.permit(:nome, :missao_id, :linguagem, :placa, :codigo)
    c = params[:circuito]
    if c.respond_to?(:to_unsafe_h)
      h = c.to_unsafe_h
      nega("O circuito ficou grande demais.") if h.to_json.bytesize > 64.kilobytes
      d = d.to_h.merge(circuito: h)
    end
    d
  end
end
