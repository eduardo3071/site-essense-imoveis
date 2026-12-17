import Link from 'next/link';
import BuscaHero from '@/components/BuscaHero';
import CartaoImovel from '@/components/CartaoImovel';
import Explorar from '@/components/Explorar';
import { catalogo } from '@/lib/dados';
import { TIPOS, tipoDoImovel } from '@/lib/imoveis';

export default async function Inicio({ searchParams }: { searchParams: Promise<{ destaque?: string }> }) {
  const { CIDADES, IMOVEIS, bairrosDe, condominios, destaques, maisBuscados, indice } = await catalogo();
  const aluguel = (await searchParams).destaque === 'aluguel';
  const lista = destaques(aluguel ? 'alugar' : 'comprar');
  const tipos = TIPOS.filter((t) => IMOVEIS.some((i) => tipoDoImovel(i)?.slug === t.slug));
  const grupos = [
    { nome: 'Bairros', itens: bairrosDe().map((b) => ({ titulo: b.bairro, sub: b.cidade, total: b.total, url: b.url })) },
    { nome: 'Condomínios', itens: condominios().map((c) => ({ titulo: c.nome, sub: c.cidade, total: c.total, url: c.url })) },
    { nome: 'Cidades', itens: CIDADES.map((c) => ({ titulo: c.nome, total: c.total, url: `/imoveis/${c.slug}` })) },
    {
      nome: 'Tipos de imóvel',
      itens: tipos.map((t) => ({ titulo: t.plural, total: IMOVEIS.filter((i) => tipoDoImovel(i)?.slug === t.slug).length, url: `/imoveis/${t.slug}` }))
    }
  ];

  return (
    <>
      <section className="hero">
        <img className="hero-fundo" src="/hero.jpg" alt="" fetchPriority="high" />
        <div className="container">
          <h1>Os melhores imóveis da cidade estão aqui.</h1>
          <BuscaHero tipos={tipos.map(({ slug, nome }) => ({ slug, nome }))} sugestoes={indice.sugestoes()} />
          <p className="busca-codigo">
            <Link href="/imoveis#codigo">Busca por código</Link>
          </p>
        </div>
      </section>

      <section className="secao" aria-labelledby="destaques">
        <div className="container">
          <div className="titulo-secao">
            <h2 id="destaques">Destaques</h2>
            <nav className="abas" aria-label="Destaques de">
              <Link href="/?destaque=venda#destaques" aria-current={!aluguel} scroll={false}>
                Venda
              </Link>
              <Link href="/?destaque=aluguel#destaques" aria-current={aluguel} scroll={false}>
                Aluguel
              </Link>
            </nav>
            <Link className="link" href={aluguel ? '/imoveis/para-alugar' : '/imoveis/a-venda'}>
              Ver mais →
            </Link>
          </div>
          <div className="grade">
            {lista.map((i, n) => (
              <CartaoImovel key={i.codigo} i={i} pretensao={aluguel ? 'alugar' : 'comprar'} prioridade={n < 4} />
            ))}
          </div>
        </div>
      </section>

      <section className="secao secao-cinza" aria-label="Serviços">
        <div className="servicos container">
          <Link className="servico" href="/financiamento-e-bancos">
            <span className="servico-icone" aria-hidden>$</span>
            Simule o financiamento
          </Link>
          <Link className="servico" href="/cadastre-seu-imovel">
            <span className="servico-icone" aria-hidden>⌂</span>
            Cadastre seu imóvel
          </Link>
          <Link className="servico" href="/fale-conosco">
            <span className="servico-icone" aria-hidden>?</span>
            Tire suas dúvidas
          </Link>
        </div>
      </section>

      <section className="secao" aria-labelledby="buscados">
        <div className="container">
          <h2 id="buscados" className="centro">
            Imóveis mais buscados
          </h2>
          <div className="carrossel">
            {maisBuscados().map((b) => (
              <Link key={b.url} href={b.url} className="buscado">
                <img src={b.foto.replace(/=w\d+-h\d+$/, '=w480-h360')} alt="" loading="lazy" />
                <span>{b.titulo}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="secao secao-cinza" aria-labelledby="explorar">
        <div className="container">
          <h2 id="explorar">Explore imóveis por bairro, cidade e tipo</h2>
          <p className="muted">Atalhos para as buscas com mais imóveis disponíveis agora.</p>
          <Explorar grupos={grupos} />
        </div>
      </section>
    </>
  );
}
