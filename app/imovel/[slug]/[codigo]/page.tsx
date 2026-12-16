import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import CartaoImovel from '@/components/CartaoImovel';
import FormContato from '@/components/FormContato';
import Galeria from '@/components/Galeria';
import { catalogo, imovelCompleto } from '@/lib/dados';
import {
  area,
  paraAlugar,
  paraVenda,
  reais,
  slug,
  tipoDoImovel,
  urlBusca,
  urlImovel
} from '@/lib/imoveis';
import { SITE, linkWhats } from '@/lib/site';

type Props = { params: Promise<{ slug: string; codigo: string }> };

export const dynamicParams = true;
export async function generateStaticParams() {
  return (await catalogo()).IMOVEIS.map((i) => ({ slug: i.slug, codigo: i.codigo }));
}

/** Acha pelo código (aceita o formato antigo do Kenlo, "SO0541-HAC0") e carrega o anúncio completo. */
async function achar(codigo: string) {
  const c = await catalogo();
  const resumo = c.buscarPorCodigo(codigo);
  return { c, i: resumo ? ((await imovelCompleto(resumo.codigo)) ?? resumo) : undefined };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { i } = await achar((await params).codigo);
  if (!i) return { title: 'Imóvel não encontrado' };
  return {
    title: `${i.tipo} ${paraVenda(i) ? 'à venda' : 'para alugar'} em ${i.bairro}, ${i.cidade} · ${i.codigo}`,
    description: i.titulo || i.descricao.slice(0, 160),
    alternates: { canonical: urlImovel(i) },
    openGraph: { images: i.fotos.slice(0, 1).map((f) => f.g) }
  };
}

export default async function Ficha({ params }: Props) {
  const p = await params;
  const { c, i } = await achar(p.codigo);
  if (!i) notFound();
  const IMOVEIS = c.IMOVEIS;
  if (p.slug !== i.slug || p.codigo !== i.codigo) permanentRedirect(urlImovel(i));

  const venda = paraVenda(i);
  const aluga = paraAlugar(i);
  const areaPrincipal = i.areaUtil || i.areaTotal;
  const tipo = tipoDoImovel(i);
  const parecidos = IMOVEIS.filter(
    (x) => x.codigo !== i.codigo && x.cidade === i.cidade && tipoDoImovel(x)?.slug === tipo?.slug && (venda ? paraVenda(x) : paraAlugar(x)) && x.fotos.length
  )
    .sort((a, b) => Math.abs((a.valorVenda || a.valorLocacao) - (i.valorVenda || i.valorLocacao)) - Math.abs((b.valorVenda || b.valorLocacao) - (i.valorVenda || i.valorLocacao)))
    .slice(0, 4);
  const numeros = [
    i.areaUtil > 0 && { rotulo: 'Área construída', valor: area(i.areaUtil) },
    i.areaTotal > 0 && i.areaTotal !== i.areaUtil && { rotulo: 'Área total', valor: area(i.areaTotal) },
    i.areaTotal > 0 && i.areaTotal === i.areaUtil && i.tipo !== 'Apartamento' && { rotulo: 'Área do terreno', valor: area(i.areaTotal) },
    i.quartos > 0 && { rotulo: 'Quartos', valor: i.quartos },
    i.suites > 0 && { rotulo: i.suites > 1 ? 'Suítes' : 'Suíte', valor: i.suites },
    i.banheiros > 0 && { rotulo: 'Banheiros', valor: i.banheiros },
    i.vagas > 0 && { rotulo: 'Vagas', valor: i.vagas }
  ].filter(Boolean) as { rotulo: string; valor: string | number }[];
  const condicoes = [i.aceitaFinanciamento && 'Aceita financiamento', i.fgts && 'Aceita FGTS', i.aceitaPermuta && 'Aceita permuta'].filter(Boolean) as string[];
  const dados = {
    '@context': 'https://schema.org',
    '@type': 'Offer',
    name: i.titulo || `${i.tipo} em ${i.bairro}`,
    price: venda ? i.valorVenda : i.valorLocacao,
    priceCurrency: 'BRL',
    url: `${SITE.url}${urlImovel(i)}`,
    image: i.fotos.slice(0, 5).map((f) => f.g),
    seller: { '@type': 'RealEstateAgent', name: SITE.nome, telephone: '+55 11 4748-8349' }
  };

  return (
    <div className="container">
      <nav className="migalhas" aria-label="Você está em">
        <Link href="/">Início</Link> › <Link href="/imoveis">Imóveis</Link> ›{' '}
        <Link href={urlBusca({ pretensao: venda ? 'comprar' : 'alugar' })}>{venda ? 'À venda' : 'Para alugar'}</Link>
        {tipo && (
          <>
            {' › '}
            <Link href={urlBusca({ pretensao: venda ? 'comprar' : 'alugar', tipo: tipo.slug })}>{tipo.plural}</Link>
          </>
        )}{' '}
        ›{' '}
        <Link href={urlBusca({ pretensao: venda ? 'comprar' : 'alugar', tipo: tipo?.slug, cidade: slug(i.cidade), bairro: slug(i.bairro) })}>
          {i.bairro}
        </Link>{' '}
        › Imóvel {i.codigo}
      </nav>

      <div className="ficha-cabeca">
        <div>
          <span className="cartao-tipo">
            {i.tipo} {venda && aluga ? 'à venda e para alugar' : venda ? 'à venda' : 'para alugar'} · Cód. {i.codigo}
          </span>
          <h1>{i.titulo || `${i.tipo} em ${i.bairro} - ${i.cidade}/${i.uf}`}</h1>
          <span className="muted">
            {i.empreendimento ? `${i.empreendimento} · ` : ''}
            {i.bairro} · {i.cidade} - {i.uf}
          </span>
        </div>
        <a className="btn btn-claro" href={linkWhats(`Olha este imóvel da Essense: ${SITE.url}${urlImovel(i)}`)} target="_blank" rel="noopener">
          Compartilhar
        </a>
      </div>

      <Galeria fotos={i.fotos} titulo={`${i.tipo} em ${i.bairro}`} />

      <div className="ficha">
        <article>
          {numeros.length > 0 && (
            <div className="numeros">
              {numeros.map((n) => (
                <div key={n.rotulo} className="numero">
                  <small>{n.rotulo}</small>
                  <b>{n.valor}</b>
                </div>
              ))}
            </div>
          )}
          {i.descricao && (
            <section>
              <h2>Descrição</h2>
              <p className="descricao">{i.descricao}</p>
            </section>
          )}
          {(i.caracteristicas.length > 0 || condicoes.length > 0) && (
            <section style={{ marginTop: 24 }}>
              <h2>Características</h2>
              <ul className="chips">
                {[...condicoes, ...i.caracteristicas].map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </section>
          )}
          <p className="aviso-valores">
            Valores dos imóveis anunciados podem sofrer alterações sem prévio aviso. As metragens informadas são aproximadas. Fale com a Essense para confirmar as
            informações atualizadas e a disponibilidade do imóvel.
          </p>
        </article>

        <aside className="lateral" aria-label="Valores e contato">
          <div className="caixa caixa-preco">
            {venda && (
              <>
                <small>Venda</small>
                <strong>{reais(i.valorVenda)}</strong>
              </>
            )}
            {aluga && (
              <div style={{ marginTop: venda ? 10 : 0 }}>
                <small>Locação</small>
                <strong>{reais(i.valorLocacao)}<span className="pequeno muted">/mês</span></strong>
              </div>
            )}
            <dl>
              {venda && areaPrincipal > 0 && (
                <>
                  <dt>Valor do m²</dt>
                  <dd>{reais(i.valorVenda / areaPrincipal)}</dd>
                </>
              )}
              {i.condominio > 0 && (
                <>
                  <dt>Condomínio</dt>
                  <dd>{reais(i.condominio)}</dd>
                </>
              )}
              {i.iptu > 0 && (
                <>
                  <dt>IPTU</dt>
                  <dd>{reais(i.iptu)}</dd>
                </>
              )}
            </dl>
            <a
              className="btn btn-whats btn-bloco"
              style={{ marginTop: 16 }}
              href={linkWhats(`Olá! Tenho interesse no imóvel ${i.codigo} (${i.tipo} em ${i.bairro}, ${i.cidade}). ${SITE.url}${urlImovel(i)}`)}
              target="_blank"
              rel="noopener"
            >
              Conversar no WhatsApp
            </a>
            <a className="btn btn-claro btn-bloco" style={{ marginTop: 8 }} href={SITE.telefoneLink}>
              Ligar {SITE.telefone}
            </a>
          </div>
          <div className="caixa">
            <h2 style={{ fontSize: '1.1rem' }}>Fale com a imobiliária</h2>
            <FormContato
              assunto="imovel"
              codigo={i.codigo}
              interesse={venda ? 'compra' : 'locacao'}
              mensagemInicial={`Olá! Tenho interesse no imóvel ${i.codigo} e gostaria de mais informações.`}
            />
            <div className="corretor" style={{ marginTop: 16 }}>
              <span className="corretor-ini" aria-hidden>
                {(i.corretor?.nome ?? 'Essense').slice(0, 1)}
              </span>
              <span className="pequeno">
                <b>{i.corretor?.nome ?? SITE.nome}</b>
                <br />
                CRECI: {i.corretor?.creci || SITE.creci} · {SITE.telefone}
              </span>
            </div>
          </div>
        </aside>
      </div>

      {parecidos.length > 0 && (
        <section className="secao" aria-labelledby="parecidos" style={{ paddingTop: 0 }}>
          <h2 id="parecidos">Já viu estes imóveis?</h2>
          <div className="grade">
            {parecidos.map((x) => (
              <CartaoImovel key={x.codigo} i={x} pretensao={venda ? 'comprar' : 'alugar'} />
            ))}
          </div>
        </section>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dados) }} />
    </div>
  );
}
