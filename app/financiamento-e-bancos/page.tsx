import type { Metadata } from 'next';
import Link from 'next/link';
import FormContato from '@/components/FormContato';
import TopoPagina from '@/components/TopoPagina';

export const metadata: Metadata = { title: 'Financiamento e bancos', description: 'Simule o financiamento do seu imóvel nos principais bancos e conte com a Essense em todo o processo.' };

// Mesmos simuladores do site antigo.
const BANCOS = [
  { nome: 'Caixa', url: 'https://www8.caixa.gov.br/siopiinternet/simulaOperacaoInternet.do?method=inicializarCasoUso', obs: 'SBPE, Minha Casa Minha Vida e uso do FGTS' },
  { nome: 'Banco do Brasil', url: 'https://www42.bb.com.br/portalbb/imobiliario/creditoimobiliario/simular,802,2250,2250.bbx', obs: 'Simulador de crédito imobiliário' },
  { nome: 'Itaú', url: 'https://credito-imobiliario.itau.com.br/', obs: 'Simulação de crédito imobiliário' },
  { nome: 'Bradesco', url: 'https://banco.bradesco/html/classic/produtos-servicos/emprestimo-e-financiamento/encontre-seu-credito/simuladores-imoveis.shtm#box1-comprar', obs: 'Simuladores para comprar imóvel' },
  { nome: 'Santander', url: 'https://www.webcasas.com.br/webcasas/?headerandfooter/#/dados-pessoais', obs: 'Simulação pelo Webcasas' }
];

export default function Financiamento() {
  return (
    <>
      <TopoPagina titulo="Financiamento e bancos" texto="Escolha um banco e faça a sua simulação. Depois, a Essense cuida da documentação e acompanha a aprovação com você." />
      <section className="secao">
        <div className="container">
          <div className="bancos">
            {BANCOS.map((b) => (
              <a key={b.nome} className="banco" href={b.url} target="_blank" rel="noopener">
                <b>{b.nome}</b>
                <span className="muted pequeno">{b.obs}</span>
                <span className="link pequeno">Simular no site do banco ↗</span>
              </a>
            ))}
          </div>
        </div>
      </section>
      <section className="secao secao-cinza">
        <div className="container duas">
          <div>
            <h2>Como a Essense ajuda</h2>
            <ol className="passos">
              <li><span><b>Simulação:</b> comparamos as condições dos bancos para o seu perfil e o valor do imóvel.</span></li>
              <li><span><b>Documentação:</b> orientamos a lista de documentos e conferimos tudo antes de enviar.</span></li>
              <li><span><b>Análise de crédito:</b> acompanhamos a aprovação e a avaliação do imóvel junto ao banco.</span></li>
              <li><span><b>Contrato e registro:</b> apoio na assinatura e no registro em cartório, até a entrega das chaves.</span></li>
            </ol>
            <p className="muted pequeno">A aprovação e as taxas dependem da análise de crédito de cada banco.</p>
            <Link className="link" href="/imoveis/a-venda?financiamento=1">
              Ver imóveis que aceitam financiamento →
            </Link>
          </div>
          <div className="caixa">
            <h2 style={{ fontSize: '1.15rem' }}>Quero ajuda com o financiamento</h2>
            <FormContato assunto="contato" interesse="compra" mensagemInicial="Olá! Quero ajuda para simular um financiamento." botao="Pedir ajuda" />
          </div>
        </div>
      </section>
    </>
  );
}
