class CompilacoesController < ApplicationController
  def create
    placa, codigo = params.require(:placa).to_s, params[:codigo].to_s
    return render(json: { erro: "Placa desconhecida." }, status: :unprocessable_entity) unless Compilacao::PLACAS.include?(placa)
    return render(json: { erro: "O código passou de 64 KB." }, status: :payload_too_large) if codigo.bytesize > 64.kilobytes
    resumo = Compilacao.resumo_de(placa, codigo)
    c = Compilacao.create_or_find_by!(resumo:) { |n| n.assign_attributes(placa:, codigo:) }
    nova = c.previously_new_record?
    parada = c.situacao == "falha" || (c.situacao == "fila" && c.updated_at < 2.minutes.ago)
    if nova || parada
      c.update!(situacao: "fila", updated_at: Time.current)
      CompilarJob.perform_later(c.id)
    end
    render json: resposta(c), status: c.situacao == "fila" ? :accepted : :ok
  end

  def show = render(json: resposta(Compilacao.find_by!(resumo: params[:tarefa])))

  private

  def resposta(c) = { tarefa: c.resumo, situacao: c.situacao, binario: c.binario, erros: c.erros, info: c.info, ms: c.ms }
end
