import type { Metadata } from 'next';
import FormContato from '@/components/FormContato';
import TopoPagina from '@/components/TopoPagina';

export const metadata: Metadata = { title: 'Cadastre seu imóvel', description: 'Quer vender ou alugar seu imóvel? Cadastre na Essense Imóveis, em Suzano/SP.' };

export default function Cadastre() {
  return (
    <>
      <TopoPagina titulo="Cadastre seu imóvel" texto="Quer vender ou alugar? Conte um pouco sobre o imóvel e um corretor da Essense entra em contato para avaliar e anunciar." />
      <section className="secao">
        <div className="container duas">
          <div className="caixa">
            <FormContato assunto="anunciar" interesse="venda_imovel" botao="Enviar cadastro">
              <label className="campo">
                Tipo do imóvel
                <select name="tipoImovel" defaultValue="">
                  <option value="">Selecione</option>
                  {['Apartamento', 'Casa', 'Sobrado', 'Terreno', 'Chácara', 'Sala comercial', 'Salão', 'Galpão', 'Outro'].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="campo">
                Você quer
                <select name="finalidade" defaultValue="Vender">
                  <option>Vender</option>
                  <option>Alugar</option>
                  <option>Vender ou alugar</option>
                </select>
              </label>
              <label className="campo">
                Bairro e cidade
                <input name="bairroImovel" maxLength={200} placeholder="Ex.: Vila Urupês, Suzano" />
              </label>
              <label className="campo">
                Valor pretendido
                <input name="valorPretendido" maxLength={60} placeholder="R$" />
              </label>
            </FormContato>
          </div>
          <div>
            <h2>Por que anunciar com a Essense</h2>
            <ol className="passos">
              <li><span><b>Avaliação:</b> um corretor visita o imóvel e indica o valor de mercado.</span></li>
              <li><span><b>Divulgação:</b> fotos, anúncio no site da Essense e nos principais portais.</span></li>
              <li><span><b>Visitas e propostas:</b> filtramos os interessados e acompanhamos cada visita.</span></li>
              <li><span><b>Fechamento seguro:</b> documentação, contrato e, na locação, administração do aluguel.</span></li>
            </ol>
            <p className="muted pequeno">Não coloque aqui documentos ou dados de outras pessoas: o corretor pede o que for necessário na conversa.</p>
          </div>
        </div>
      </section>
    </>
  );
}
