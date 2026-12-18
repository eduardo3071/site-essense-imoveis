// CÓPIA de lib/imoveis.ts do site (mantenha as duas iguais). Não edite só aqui.
// Tipos e regras de busca dos imóveis. Os dados vêm de lib/dados.ts (Supabase).

export type Foto = { g: string; m: string; legenda: string };
export type Imovel = {
  codigo: string;
  slug: string;
  tipo: string;
  categoria: string;
  finalidade: 'venda' | 'locacao' | 'ambos';
  valorVenda: number;
  valorLocacao: number;
  condominio: number;
  iptu: number;
  cidade: string;
  bairro: string;
  uf: string;
  empreendimento: string;
  areaUtil: number;
  areaTotal: number;
  quartos: number;
  suites: number;
  banheiros: number;
  vagas: number;
  titulo: string;
  descricao: string;
  caracteristicas: string[];
  aceitaFinanciamento: boolean;
  aceitaPermuta: boolean;
  fgts: boolean;
  destaque: boolean;
  /** Nas listas vem só a capa; na página do imóvel, todas. */
  fotos: Foto[];
  totalFotos: number;
  corretor: { nome: string; creci: string } | null;
  atualizadoEm: string;
  criadoEm: string;
};
export type Pessoa = { nome: string; creci: string; cargo: string; foto: string };


export type Pretensao = 'comprar' | 'alugar';
export const PRETENSAO_SLUG: Record<Pretensao, string> = { comprar: 'a-venda', alugar: 'para-alugar' };

export function slug(s: string) {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const urlImovel = (i: Imovel) => `/imovel/${i.slug}/${i.codigo}`;

/** "AP0788", "ap 788" e "AP-788" viram "ap788". */
export function codigoSimples(c: string) {
  const s = slug(c).replace(/-/g, '');
  const m = s.match(/^([a-z]+)0*(\d+)/);
  return m ? `${m[1]}${m[2]}` : s;
}

export function paraVenda(i: Imovel) {
  return i.finalidade !== 'locacao' && i.valorVenda > 0;
}
export function paraAlugar(i: Imovel) {
  return i.finalidade !== 'venda' && i.valorLocacao > 0;
}

// Tipos agrupados como no site atual (plural para os títulos).
export const TIPOS: { slug: string; nome: string; plural: string; inclui: string[] }[] = [
  { slug: 'apartamento', nome: 'Apartamento', plural: 'Apartamentos', inclui: ['Apartamento', 'Apartamento Duplex', 'Studio', 'Loft', 'Cobertura'] },
  { slug: 'casa', nome: 'Casa', plural: 'Casas', inclui: ['Casa'] },
  { slug: 'sobrado', nome: 'Sobrado', plural: 'Sobrados', inclui: ['Sobrado'] },
  { slug: 'terreno', nome: 'Terreno', plural: 'Terrenos', inclui: ['Terreno'] },
  { slug: 'chacara', nome: 'Chácara', plural: 'Chácaras', inclui: ['Chácara', 'Sítio', 'Fazenda'] },
  { slug: 'salao', nome: 'Salão', plural: 'Salões', inclui: ['Salão', 'Loja'] },
  { slug: 'sala', nome: 'Sala comercial', plural: 'Salas comerciais', inclui: ['Sala'] },
  { slug: 'galpao', nome: 'Galpão', plural: 'Galpões', inclui: ['Galpão'] },
  { slug: 'predio', nome: 'Prédio', plural: 'Prédios', inclui: ['Prédio'] }
];
export const tipoDoImovel = (i: Imovel) => TIPOS.find((t) => t.inclui.includes(i.tipo));
// ---------- Busca ----------
export type Filtros = {
  pretensao?: Pretensao;
  tipo?: string; // slug de TIPOS
  cidade?: string; // slug
  bairro?: string; // slug
  q?: string;
  codigo?: string;
  quartos?: number;
  vagas?: number;
  precoMin?: number;
  precoMax?: number;
  areaMin?: number;
  financiamento?: boolean;
  ordem?: 'recentes' | 'menor-preco' | 'maior-preco' | 'maior-area';
  pagina?: number;
};

export function urlBusca(f: Filtros) {
  const seg = [f.pretensao && PRETENSAO_SLUG[f.pretensao], f.tipo, f.cidade, f.cidade && f.bairro].filter(Boolean);
  const p = new URLSearchParams();
  const extra: [keyof Filtros, unknown][] = [
    ['q', f.q], ['codigo', f.codigo], ['quartos', f.quartos], ['vagas', f.vagas], ['precoMin', f.precoMin],
    ['precoMax', f.precoMax], ['areaMin', f.areaMin], ['financiamento', f.financiamento ? '1' : ''],
    ['ordem', f.ordem && f.ordem !== 'recentes' ? f.ordem : ''], ['pagina', f.pagina && f.pagina > 1 ? f.pagina : '']
  ];
  for (const [k, v] of extra) if (v) p.set(k, String(v));
  const qs = p.toString();
  return `/imoveis${seg.length ? '/' + seg.join('/') : ''}${qs ? '?' + qs : ''}`;
}

const normal = (s: string) => slug(s).replace(/-/g, ' ');

export function preco(i: Imovel, pretensao?: Pretensao) {
  if (pretensao === 'alugar') return i.valorLocacao;
  if (pretensao === 'comprar') return i.valorVenda;
  return i.valorVenda || i.valorLocacao;
}

// ---------- Formatação ----------
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const reais = (v: number) => BRL.format(v);
export const area = (v: number) => `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(v)} m²`;

export function resumo(i: Imovel) {
  const partes = [
    i.areaUtil || i.areaTotal ? area(i.areaUtil || i.areaTotal) : '',
    i.quartos ? `${i.quartos} ${i.quartos > 1 ? 'quartos' : 'quarto'}` : '',
    i.suites ? `${i.suites} ${i.suites > 1 ? 'suítes' : 'suíte'}` : '',
    i.vagas ? `${i.vagas} ${i.vagas > 1 ? 'vagas' : 'vaga'}` : ''
  ];
  return partes.filter(Boolean);
}

// ---------- Catálogo (funções que dependem da lista de imóveis) ----------
export type Catalogo = ReturnType<typeof criarCatalogo>;

export function criarCatalogo(IMOVEIS: Imovel[], EQUIPE: Pessoa[]) {
  function buscarPorCodigo(codigo: string) {
    const c = decodeURIComponent(codigo).toUpperCase().trim();
    // Links do site antigo terminam com um sufixo ("SO0541-HAC0").
    return IMOVEIS.find((i) => i.codigo.toUpperCase() === c) ?? IMOVEIS.find((i) => i.codigo.toUpperCase() === c.split('-')[0]);
  }


  const CIDADES = contar(IMOVEIS.map((i) => i.cidade)).map(([nome, total]) => ({ nome, slug: slug(nome), total }));

  function bairrosDe(cidade?: string) {
    const lista = IMOVEIS.filter((i) => !cidade || i.cidade === cidade).map((i) => `${i.bairro}|${i.cidade}`);
    return contar(lista).map(([k, total]) => {
      const [bairro, cid] = k.split('|');
      return { bairro, cidade: cid, total, url: `/imoveis/${slug(cid)}/${slug(bairro)}` };
    });
  }

  function condominios() {
    return contar(IMOVEIS.filter((i) => i.empreendimento).map((i) => `${i.empreendimento}|${i.cidade}`)).map(([k, total]) => {
      const [nome, cidade] = k.split('|');
      return { nome, cidade, total, url: `/imoveis?q=${encodeURIComponent(nome)}` };
    });
  }

  function contar(lista: string[]) {
    const m = new Map<string, number>();
    for (const x of lista) if (x) m.set(x, (m.get(x) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
  }

  /** "Imóveis mais buscados": tipo + bairro com mais ofertas à venda (como no site atual). */
  function maisBuscados(qtd = 12) {
    const grupos = new Map<string, { tipo: (typeof TIPOS)[number]; i: Imovel; total: number; pretensao: Pretensao }>();
    for (const i of IMOVEIS) {
      const t = tipoDoImovel(i);
      if (!t) continue;
      const pretensao: Pretensao = paraVenda(i) ? 'comprar' : 'alugar';
      const k = `${pretensao}|${t.slug}|${i.cidade}|${i.bairro}`;
      const g = grupos.get(k);
      if (g) g.total++;
      else grupos.set(k, { tipo: t, i, total: 1, pretensao });
    }
    return [...grupos.values()]
      .filter((g) => g.i.fotos.length)
      .sort((a, b) => b.total - a.total)
      .slice(0, qtd)
      .map((g) => ({
        titulo: `${g.tipo.plural} ${g.pretensao === 'comprar' ? 'à venda' : 'para alugar'} ${g.i.bairro}`,
        url: `/imoveis/${PRETENSAO_SLUG[g.pretensao]}/${g.tipo.slug}/${slug(g.i.cidade)}/${slug(g.i.bairro)}`,
        foto: g.i.fotos[0].m || g.i.fotos[0].g,
        total: g.total
      }));
  }

  function destaques(pretensao: Pretensao, qtd = 8) {
    const base = IMOVEIS.filter((i) => i.fotos.length && (pretensao === 'comprar' ? paraVenda(i) : paraAlugar(i)));
    // Primeiro os marcados como destaque; depois os atualizados mais recentemente.
    return [...base.filter((i) => i.destaque), ...base.filter((i) => !i.destaque)].slice(0, qtd);
  }

  /** Lê /imoveis/[a-venda|para-alugar]/[tipo]/[cidade]/[bairro] (todos opcionais, nessa ordem). */
  function lerSegmentos(seg: string[] = []): Partial<Filtros> | null {
    const f: Partial<Filtros> = {};
    const s = [...seg].map((x) => decodeURIComponent(x).toLowerCase());
    if (s[0] === 'a-venda' || s[0] === 'para-alugar') f.pretensao = s.shift() === 'a-venda' ? 'comprar' : 'alugar';
    if (s[0] && TIPOS.some((t) => t.slug === s[0])) f.tipo = s.shift();
    if (s[0]) {
      if (!CIDADES.some((c) => c.slug === s[0])) return null;
      f.cidade = s.shift();
    }
    if (s[0]) f.bairro = s.shift();
    if (s.length) return null;
    return f;
  }

  function buscar(f: Filtros) {
    const t = f.tipo ? TIPOS.find((x) => x.slug === f.tipo) : undefined;
    const q = f.q ? normal(f.q) : '';
    const lista = IMOVEIS.filter((i) => {
      if (f.codigo) return i.codigo.toUpperCase().includes(f.codigo.toUpperCase().trim()) || codigoSimples(i.codigo) === codigoSimples(f.codigo);
      if (f.pretensao === 'comprar' && !paraVenda(i)) return false;
      if (f.pretensao === 'alugar' && !paraAlugar(i)) return false;
      if (t && !t.inclui.includes(i.tipo)) return false;
      if (f.cidade && slug(i.cidade) !== f.cidade) return false;
      if (f.bairro && slug(i.bairro) !== f.bairro) return false;
      if (f.quartos && i.quartos < f.quartos) return false;
      if (f.vagas && i.vagas < f.vagas) return false;
      if (f.areaMin && (i.areaUtil || i.areaTotal) < f.areaMin) return false;
      if (f.financiamento && !i.aceitaFinanciamento) return false;
      const p = preco(i, f.pretensao);
      if (f.precoMin && p < f.precoMin) return false;
      if (f.precoMax && p > f.precoMax) return false;
      if (q && !q.split(' ').every((palavra) => normal(`${i.bairro} ${i.cidade} ${i.empreendimento} ${i.tipo} ${i.codigo} ${i.titulo}`).includes(palavra)))
        return false;
      return true;
    });
    const ordem = f.ordem ?? 'recentes';
    if (ordem === 'menor-preco') lista.sort((a, b) => preco(a, f.pretensao) - preco(b, f.pretensao));
    if (ordem === 'maior-preco') lista.sort((a, b) => preco(b, f.pretensao) - preco(a, f.pretensao));
    if (ordem === 'maior-area') lista.sort((a, b) => (b.areaUtil || b.areaTotal) - (a.areaUtil || a.areaTotal));
    return lista;
  }

  function tituloBusca(f: Filtros) {
    const t = f.tipo ? TIPOS.find((x) => x.slug === f.tipo) : undefined;
    const cidade = f.cidade ? CIDADES.find((c) => c.slug === f.cidade)?.nome : undefined;
    const bairro = f.bairro ? IMOVEIS.find((i) => slug(i.bairro) === f.bairro && (!f.cidade || slug(i.cidade) === f.cidade))?.bairro : undefined;
    const oque = t ? t.plural : 'Imóveis';
    const pret = f.pretensao === 'comprar' ? ' à venda' : f.pretensao === 'alugar' ? ' para alugar' : '';
    const onde = bairro ? ` em ${bairro}${cidade ? `, ${cidade}` : ''}` : cidade ? ` em ${cidade}` : '';
    return `${oque}${pret}${onde}`;
  }

  return { IMOVEIS, EQUIPE, CIDADES, buscarPorCodigo, bairrosDe, condominios, maisBuscados, destaques, lerSegmentos, buscar, tituloBusca };
}
