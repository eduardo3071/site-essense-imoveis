import type { Metadata } from 'next';
import Link from 'next/link';
import TopoPagina from '@/components/TopoPagina';
import { catalogo } from '@/lib/dados';

export const metadata: Metadata = { title: 'Quem somos', description: 'Conheça a Essense Negócios Imobiliários, imobiliária com sede própria em Suzano/SP.' };

export default async function QuemSomos() {
  const { CIDADES, IMOVEIS } = await catalogo();
  return (
    <>
      <TopoPagina titulo="Quem somos" texto="Essense Negócios Imobiliários: atendimento diferenciado para comprar, vender, alugar e financiar." />
      <section className="secao">
        <div className="container duas">
          <div className="texto">
            <p>
              A <b>Essense Negócios Imobiliários</b> é uma empresa que se empenha em oferecer um atendimento diferenciado e de excelência. Tem como objetivo
              superar as expectativas individuais de cada cliente.
            </p>
            <p>
              Com uma equipe de corretores dedicados e experientes, buscamos entender o perfil único de cada cliente, oferecendo soluções personalizadas que
              atendem de forma precisa e satisfatória às suas necessidades, seja na conquista da casa própria, na locação ou administração de imóveis, ou ainda
              em serviços de financiamento bancário.
            </p>
            <p>
              Localizada em sede própria, na cidade de Suzano, a Essense também amplia sua atuação para outras cidades, sempre com o compromisso de encontrar a
              melhor oportunidade para seus clientes.
            </p>
            <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link className="btn" href="/imoveis">
                Ver imóveis
              </Link>
              <Link className="btn btn-claro" href="/nossa-equipe">
                Conhecer a equipe
              </Link>
            </p>
          </div>
          <div className="caixa">
            <img src="/marca/chaves-dourado.png" alt="" style={{ maxWidth: 160, margin: '0 auto 16px' }} />
            <div className="numeros" style={{ margin: 0 }}>
              <div className="numero">
                <small>Imóveis no site</small>
                <b>{IMOVEIS.length}</b>
              </div>
              <div className="numero">
                <small>Cidades</small>
                <b>{CIDADES.length}</b>
              </div>
              <div className="numero">
                <small>Sede</small>
                <b>Suzano/SP</b>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
