import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import AlternarFiltros from '@/components/AlternarFiltros';
import CampoBusca from '@/components/CampoBusca';
import CartaoImovel from '@/components/CartaoImovel';
import Ordenar from '@/components/Ordenar';
import { catalogo } from '@/lib/dados';
import { rotulosIntencao, type ResultadoBusca } from '@/lib/busca';
import { TIPOS, type Filtros, type Imovel, type Pretensao, codigoSimples, preco, slug, tipoDoImovel, urlBusca, urlImovel } from '@/lib/imoveis';

const POR_PAGINA = 24;
type Props = { params: Promise<{ filtros?: string[] }>; searchParams: Promise<Record<string, string | undefined>> };

const pagina1 = (f: Filtros) => !f.pagina || f.pagina === 1;
const numero = (v?: string) => {
  const n = Number(String(v ?? '').replace(/\D/g, ''));
  return n > 0 ? n : undefined;
};

async function lerFiltros({ params, searchParams }: Props): Promise<{ f: Filtros; canonica?: string }> {
  const { CIDADES, IMOVEIS, lerSegmentos } = await catalogo();
  const seg = lerSegmentos((await params).filtros);
  if (!seg) notFound();
  const q = await searchParams;
  // O formulário de filtros manda pretensão, tipo, cidade e bairro na URL: viram caminho (/imoveis/a-venda/casa/suzano).
  const doForm = ['pretensao', 'tipo', 'cidade', 'bairro'].some((k) => k in q);
  const f: Filtros = {
    pretensao: doForm ? ((q.pretensao as Pretensao) || undefined) : seg.pretensao,
    tipo: doForm ? q.tipo || undefined : seg.tipo,
    cidade: doForm ? q.cidade || undefined : seg.cidade,
    bairro: doForm ? q.bairro || undefined : seg.bairro,
    q: q.q?.trim() || undefined,
    codigo: q.codigo?.trim() || undefined,
    quartos: numero(q.quartos),
    vagas: numero(q.vagas),
    precoMin: numero(q.precoMin),
    precoMax: numero(q.precoMax),
    areaMin: numero(q.areaMin),
    financiamento: q.financiamento === '1',
    ordem: (['menor-preco', 'maior-preco', 'maior-area'].includes(q.ordem ?? '') ? q.ordem : 'recentes') as Filtros['ordem'],
    pagina: numero(q.pagina) ?? 1
  };
  if (f.pretensao && f.pretensao !== 'comprar' && f.pretensao !== 'alugar') f.pretensao = undefined;
  if (f.cidade && !CIDADES.some((c) => c.slug === f.cidade)) f.cidade = undefined;
  if (!f.cidade) f.bairro = undefined;
  // Bairro que não é daquela cidade (trocou a cidade no filtro): mostra a cidade toda.
  if (f.bairro && !IMOVEIS.some((i) => slug(i.cidade) === f.cidade && slug(i.bairro) === f.bairro)) f.bairro = undefined;
  return { f, canonica: doForm ? urlBusca({ ...f, pagina: 1 }) : undefined };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { f } = await lerFiltros(props);
  const { tituloBusca } = await catalogo();
  const titulo = f.q ? `Busca: ${f.q}` : tituloBusca(f);
  return {
    title: titulo,
    description: `${titulo}: veja fotos, valores e detalhes. Essense Imóveis, imobiliária em Suzano/SP.`,
    alternates: { canonical: urlBusca({ ...f, pagina: undefined, ordem: undefined }) }
  };
}

export default async function Lista(props: Props) {
  const { f, canonica } = await lerFiltros(props);
  if (canonica) redirect(canonica);
  const { CIDADES, IMOVEIS, bairrosDe, buscar, tituloBusca, indice, destaques } = await catalogo();

  // Texto livre: a busca inteligente interpreta; os outros filtros escolhidos nos campos continuam valendo.
  let inteligente: ResultadoBusca | null = null;
  let achados: Imovel[];
  if (f.q) {
    // Código digitado no lugar do texto ("AP0788"): vai direto para o anúncio.
    const porCodigo = IMOVEIS.find((i) => codigoSimples(i.codigo) === codigoSimples(f.q!));
    if (porCodigo && /^[a-z]{2,3}\s?-?\s?\d{2,5}$/i.test(f.q.trim())) redirect(urlImovel(porCodigo));
    const base = buscar({ ...f, q: undefined, pretensao: undefined, ordem: undefined, pagina: undefined });
    inteligente = indice.buscar(f.q, base, f.pretensao);
    const pret = inteligente.intencao.pretensao;
    // "aluguel" no texto com "Comprar" selecionado: vale o texto (e a URL acompanha).
    if (pret && pret !== f.pretensao) redirect(urlBusca({ ...f, pretensao: pret, pagina: undefined }));
    achados = inteligente.exatos;
    const o = f.ordem ?? 'recentes';
    if (o === 'menor-preco') achados = [...achados].sort((a, b) => preco(a, f.pretensao) - preco(b, f.pretensao));
    if (o === 'maior-preco') achados = [...achados].sort((a, b) => preco(b, f.pretensao) - preco(a, f.pretensao));
    if (o === 'maior-area') achados = [...achados].sort((a, b) => (b.areaUtil || b.areaTotal) - (a.areaUtil || a.areaTotal));
  } else achados = buscar(f);
  // Nada entendido ("xyzqw"): nenhuma palavra existe nos anúncios
  const semSentido = Boolean(inteligente && !inteligente.entendeu && inteligente.intencao.termos.length && inteligente.ignoradas.length === inteligente.intencao.termos.length);
  if (semSentido) achados = [];
  const parecidos = inteligente && pagina1(f) ? inteligente.parecidos : [];
  const sugeridos = (semSentido || (inteligente && !achados.length && !parecidos.length)) ? destaques(f.pretensao ?? 'comprar', 8) : [];
  const paginas = Math.max(1, Math.ceil(achados.length / POR_PAGINA));
  const pagina = Math.min(f.pagina ?? 1, paginas);
  const lista = achados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const cidade = CIDADES.find((c) => c.slug === f.cidade);
  const bairros = cidade ? bairrosDe(cidade.nome) : [];
  const tipos = TIPOS.filter((t) => IMOVEIS.some((i) => tipoDoImovel(i)?.slug === t.slug));
  const titulo = tituloBusca(f);
  const entendido = inteligente ? rotulosIntencao(inteligente.intencao).filter((r) => !(r.startsWith('Para ') && f.pretensao)) : [];

  const migalhas = [
    { nome: 'Início', url: '/' },
    { nome: 'Imóveis', url: '/imoveis' },
    f.pretensao && { nome: f.pretensao === 'comprar' ? 'À venda' : 'Para alugar', url: urlBusca({ pretensao: f.pretensao }) },
    f.tipo && { nome: TIPOS.find((t) => t.slug === f.tipo)?.plural ?? '', url: urlBusca({ pretensao: f.pretensao, tipo: f.tipo }) },
    cidade && { nome: cidade.nome, url: urlBusca({ pretensao: f.pretensao, tipo: f.tipo, cidade: f.cidade }) }
  ].filter(Boolean) as { nome: string; url: string }[];

  return (
    <div className="container">
      <nav className="migalhas" aria-label="Você está em">
        {migalhas.map((m, n) => (
          <span key={m.url}>
            {n > 0 && ' › '}
            <Link href={m.url}>{m.nome}</Link>
          </span>
        ))}
      </nav>
      <div className="lista">
        <aside aria-label="Filtros">
          <AlternarFiltros>
            <form action="/imoveis" method="get" className="form">
              <h2>Filtrar imóveis</h2>
              <label className="campo">
                Pretensão
                <select name="pretensao" defaultValue={f.pretensao ?? ''}>
                  <option value="">Comprar ou alugar</option>
                  <option value="comprar">Comprar</option>
                  <option value="alugar">Alugar</option>
                </select>
              </label>
              <label className="campo">
                Tipo de imóvel
                <select name="tipo" defaultValue={f.tipo ?? ''}>
                  <option value="">Todos</option>
                  {tipos.map((t) => (
                    <option key={t.slug} value={t.slug}>
                      {t.plural}
                    </option>
                  ))}
                </select>
              </label>
              <label className="campo">
                Cidade
                <select name="cidade" defaultValue={f.cidade ?? ''}>
                  <option value="">Todas</option>
                  {CIDADES.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.nome} ({c.total})
                    </option>
                  ))}
                </select>
              </label>
              {cidade && (
                <label className="campo">
                  Bairro
                  <select name="bairro" defaultValue={f.bairro ?? ''}>
                    <option value="">Todos os bairros</option>
                    {bairros.map((b) => (
                      <option key={b.bairro} value={slug(b.bairro)}>
                        {b.bairro} ({b.total})
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="campo">
                Escreva o que você procura
                <CampoBusca sugestoes={indice.sugestoes()} inicial={f.q ?? ''} placeholder="Ex.: casa com piscina no Urupês" key={f.q ?? ''} />
              </label>
              <div className="campo-duplo">
                <label className="campo">
                  Preço mínimo
                  <input name="precoMin" inputMode="numeric" defaultValue={f.precoMin ?? ''} placeholder="R$" />
                </label>
                <label className="campo">
                  Preço máximo
                  <input name="precoMax" inputMode="numeric" defaultValue={f.precoMax ?? ''} placeholder="R$" />
                </label>
              </div>
              <div className="campo-duplo">
                <label className="campo">
                  Quartos
                  <select name="quartos" defaultValue={f.quartos ?? ''}>
                    <option value="">Qualquer</option>
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n}+
                      </option>
                    ))}
                  </select>
                </label>
                <label className="campo">
                  Vagas
                  <select name="vagas" defaultValue={f.vagas ?? ''}>
                    <option value="">Qualquer</option>
                    {[1, 2, 3].map((n) => (
                      <option key={n} value={n}>
                        {n}+
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="campo">
                Área mínima (m²)
                <input name="areaMin" inputMode="numeric" defaultValue={f.areaMin ?? ''} />
              </label>
              <label className="marcar">
                <input type="checkbox" name="financiamento" value="1" defaultChecked={f.financiamento} /> Aceita financiamento
              </label>
              <button className="btn btn-bloco" type="submit">
                Buscar
              </button>
              <Link className="link pequeno centro" href="/imoveis">
                Limpar filtros
              </Link>
            </form>
            <form action="/imoveis" method="get" className="form" style={{ borderTop: '1px solid var(--linha)', paddingTop: 12 }}>
              <label className="campo" htmlFor="codigo">
                Busca por código
              </label>
              <div className="campo-duplo" style={{ gridTemplateColumns: '1fr auto' }}>
                <input id="codigo" name="codigo" className="campo" defaultValue={f.codigo ?? ''} placeholder="Ex.: AP0788" style={{ border: '1px solid var(--linha)', borderRadius: 10, padding: '10px 12px' }} />
                <button className="btn" type="submit">
                  Ir
                </button>
              </div>
            </form>
          </AlternarFiltros>
        </aside>

        <section aria-labelledby="titulo-lista">
          <div className="lista-topo">
            <div>
              <h1 id="titulo-lista">{f.codigo ? `Código "${f.codigo}"` : f.q ? `Resultados para “${f.q}”` : titulo}</h1>
              <span className="muted">
                {achados.length} {achados.length === 1 ? 'imóvel encontrado' : 'imóveis encontrados'}
                {f.q && (f.pretensao || f.tipo || f.cidade) ? ` · ${titulo.toLowerCase()}` : ''}
              </span>
            </div>
            <Suspense>
              <Ordenar valor={f.ordem ?? 'recentes'} comBusca={Boolean(f.q)} />
            </Suspense>
          </div>

          {inteligente && (
            <div className="entendemos" aria-live="polite">
              {inteligente.intencao.anunciar && (
                <p className="aviso-anunciar">
                  Quer vender ou alugar o seu imóvel? <Link href="/cadastre-seu-imovel">Anuncie com a Essense →</Link>
                </p>
              )}
              {inteligente.intencao.correcoes.length > 0 && (
                <p className="pequeno">
                  Procuramos por{' '}
                  {inteligente.intencao.correcoes.map((c, n) => (
                    <span key={c.digitado}>
                      {n > 0 && ', '}
                      <b>{c.entendido}</b> <span className="muted">(você escreveu “{c.digitado}”)</span>
                    </span>
                  ))}
                  .
                </p>
              )}
              {entendido.length > 0 && !semSentido && (
                <>
                  <span className="pequeno muted">Entendemos:</span>
                  <ul className="chips">
                    {entendido.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </>
              )}
              {inteligente.ignoradas.length > 0 && !semSentido && (
                <p className="pequeno muted">
                  Nenhum anúncio fala em {inteligente.ignoradas.map((p) => `“${p}”`).join(', ')}; essa parte ficou de fora.
                </p>
              )}
            </div>
          )}

          {lista.length ? (
            <div className="grade">
              {lista.map((i, n) => (
                <CartaoImovel key={i.codigo} i={i} pretensao={f.pretensao} prioridade={n < 3} />
              ))}
            </div>
          ) : (
            <div className="vazio">
              <h2>{semSentido ? `Não encontramos nada para “${f.q}”` : inteligente ? 'Nenhum imóvel com tudo o que você pediu' : 'Nenhum imóvel com esses filtros'}</h2>
              <p className="muted">
                {semSentido
                  ? 'Tente escrever de outro jeito, por exemplo: “casa com 3 quartos no Urupês até 600 mil”.'
                  : parecidos.length
                    ? 'Separamos abaixo os mais parecidos. Muitos imóveis também chegam antes de entrar no site.'
                    : 'Tente tirar algum filtro ou fale com a gente: muitos imóveis chegam antes de entrar no site.'}
              </p>
              <Link className="btn" href="/fale-conosco">
                Pedir ajuda para encontrar
              </Link>
            </div>
          )}

          {parecidos.length > 0 && (
            <section className="parecidos" aria-labelledby="titulo-parecidos">
              <h2 id="titulo-parecidos">{achados.length ? 'Também podem te interessar' : 'Os mais parecidos com o que você procura'}</h2>
              <p className="muted pequeno">Diferem em algum ponto do que você pediu. O motivo aparece em cada um.</p>
              <div className="grade">
                {parecidos.map((p) => (
                  <div key={p.i.codigo} className="parecido">
                    <CartaoImovel i={p.i} pretensao={f.pretensao} />
                    {p.motivos.length > 0 && (
                      <ul className="motivos">
                        {p.motivos.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {sugeridos.length > 0 && (
            <section className="parecidos" aria-labelledby="titulo-sugeridos">
              <h2 id="titulo-sugeridos">Imóveis em destaque</h2>
              <div className="grade">
                {sugeridos.map((i) => (
                  <CartaoImovel key={i.codigo} i={i} pretensao={f.pretensao} />
                ))}
              </div>
            </section>
          )}
          {paginas > 1 && (
            <nav className="paginas" aria-label="Páginas">
              {Array.from({ length: paginas }, (_, n) => n + 1).map((p) =>
                p === pagina ? (
                  <span key={p} aria-current="page">
                    {p}
                  </span>
                ) : (
                  <Link key={p} href={urlBusca({ ...f, pagina: p })}>
                    {p}
                  </Link>
                )
              )}
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
