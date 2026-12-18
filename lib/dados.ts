import 'server-only';
import { cache } from 'react';
import { criarIndice } from './busca';
import { criarCatalogo, type Foto, type Imovel, type Pessoa } from './imoveis';

/**
 * Fonte dos dados do site, nesta ordem:
 *
 * 1. Com SITE_API_URL (Vercel), tudo vem da API do site (pasta backend/, NestJS + Prisma).
 * 2. Com SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY configurados (Vercel), os imóveis e a equipe vêm do
 * Supabase e são atualizados a cada 5 minutos (ou na hora, chamando /api/revalidar).
 * Sem essas variáveis (ex.: rodando no computador sem .env.local), usa os arquivos data/*.json.
 */
export const URL_SUPABASE = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/$/, '');
export const CHAVE_SUPABASE = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
export const usaSupabase = Boolean(URL_SUPABASE && CHAVE_SUPABASE);
export const URL_API = (process.env.SITE_API_URL ?? '').replace(/\/$/, '');
export const usaApi = Boolean(URL_API);
export const TAG_DADOS = 'imoveis';
const ATUALIZAR_A_CADA = 300; // segundos

/** GET na API do site (backend/). `null` quando o imóvel não existe (404). */
async function api<T>(caminho: string): Promise<T | null> {
  const r = await fetch(`${URL_API}${caminho}`, {
    headers: { Accept: 'application/json' },
    next: { revalidate: ATUALIZAR_A_CADA, tags: [TAG_DADOS] },
    signal: AbortSignal.timeout(30000)
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`API do site respondeu ${r.status} em ${caminho.split('?')[0]}`);
  return r.json() as Promise<T>;
}

async function rest<T>(caminho: string): Promise<T> {
  const r = await fetch(`${URL_SUPABASE}/rest/v1/${caminho}`, {
    headers: { apikey: CHAVE_SUPABASE, Accept: 'application/json' },
    next: { revalidate: ATUALIZAR_A_CADA, tags: [TAG_DADOS] }
  });
  if (!r.ok) throw new Error(`Supabase respondeu ${r.status} em ${caminho.split('?')[0]}`);
  return r.json() as Promise<T>;
}

/** Lê uma tabela inteira em páginas de 1000 linhas (limite da API do Supabase). */
async function tudo<T>(tabela: string, consulta: string): Promise<T[]> {
  const linhas: T[] = [];
  for (let de = 0; ; de += 1000) {
    const parte = await rest<T[]>(`${tabela}?${consulta}&limit=1000&offset=${de}`);
    linhas.push(...parte);
    if (parte.length < 1000) return linhas;
  }
}

type Linha = {
  codigo: string; slug: string; titulo: string; tipo: string; categoria: string; finalidade: Imovel['finalidade'];
  valor_venda: number; valor_locacao: number; condominio: number; iptu: number; cidade: string; bairro: string; uf: string;
  empreendimento: string; area_util: number; area_total: number; quartos: number; suites: number; banheiros: number; vagas: number;
  descricao?: string; caracteristicas: string[] | null; aceita_financiamento: boolean; aceita_permuta: boolean; fgts: boolean;
  destaque: boolean; fotos: Foto[] | null; total_fotos?: number; corretor_nome: string | null; corretor_creci: string | null;
  atualizado_em: string | null; criado_em: string | null;
};

const n = (v: unknown) => Number(v) || 0;
function deLinha(l: Linha): Imovel {
  const fotos = l.fotos ?? [];
  return {
    codigo: l.codigo,
    slug: l.slug,
    titulo: l.titulo ?? '',
    tipo: l.tipo ?? '',
    categoria: l.categoria ?? '',
    finalidade: l.finalidade,
    valorVenda: n(l.valor_venda),
    valorLocacao: n(l.valor_locacao),
    condominio: n(l.condominio),
    iptu: n(l.iptu),
    cidade: l.cidade ?? '',
    bairro: l.bairro ?? '',
    uf: l.uf || 'SP',
    empreendimento: l.empreendimento ?? '',
    areaUtil: n(l.area_util),
    areaTotal: n(l.area_total),
    quartos: n(l.quartos),
    suites: n(l.suites),
    banheiros: n(l.banheiros),
    vagas: n(l.vagas),
    descricao: l.descricao ?? '',
    caracteristicas: l.caracteristicas ?? [],
    aceitaFinanciamento: !!l.aceita_financiamento,
    aceitaPermuta: !!l.aceita_permuta,
    fgts: !!l.fgts,
    destaque: !!l.destaque,
    fotos,
    totalFotos: l.total_fotos ?? fotos.length,
    corretor: l.corretor_nome ? { nome: l.corretor_nome, creci: l.corretor_creci ?? '' } : null,
    atualizadoEm: l.atualizado_em ?? '',
    criadoEm: l.criado_em ?? ''
  } as Imovel;
}

// Arquivos locais (usados só sem Supabase). Carregados sob demanda para não pesar quando o banco está ligado.
async function locais() {
  const [{ default: imoveis }, { default: equipe }] = await Promise.all([import('@/data/imoveis.json'), import('@/data/equipe.json')]);
  return {
    imoveis: (imoveis as Omit<Imovel, 'totalFotos'>[]).map((i) => ({ ...i, totalFotos: i.fotos.length })) as Imovel[],
    equipe: equipe as Pessoa[]
  };
}

// O índice da busca inteligente leva ~0,1 s para montar: fica guardado enquanto os imóveis não mudarem.
let indiceGuardado: { chave: string; indice: ReturnType<typeof criarIndice> } | null = null;
function indiceDe(imoveis: Imovel[]) {
  const chave = imoveis.map((i) => `${i.codigo}:${i.atualizadoEm}:${i.descricao.length}`).join('|');
  if (indiceGuardado?.chave !== chave) indiceGuardado = { chave, indice: criarIndice(imoveis) };
  return indiceGuardado.indice;
}

/** Todos os imóveis publicados (só a foto de capa; com a descrição, usada pela busca) e a equipe. */
export const catalogo = cache(async () => {
  if (usaApi) {
    const r = await api<{ imoveis: Imovel[]; equipe: Pessoa[] }>('/catalogo');
    const imoveis = r?.imoveis ?? [];
    return { ...criarCatalogo(imoveis, r?.equipe ?? []), indice: indiceDe(imoveis) };
  }
  if (!usaSupabase) {
    const { imoveis, equipe } = await locais();
    return { ...criarCatalogo(imoveis, equipe), indice: indiceDe(imoveis) };
  }
  const [linhas, textos, equipe] = await Promise.all([
    tudo<Linha>('imoveis_resumo', 'select=*&order=atualizado_em.desc.nullslast,codigo'),
    // A descrição vem à parte (a lista leve não traz) só para a busca procurar nela.
    tudo<{ codigo: string; descricao: string | null }>('imoveis', 'select=codigo,descricao&publicado=is.true&order=codigo'),
    tudo<Pessoa>('equipe', 'select=nome,creci,cargo,foto&order=ordem,nome')
  ]);
  const descricao = new Map(textos.map((t) => [t.codigo, t.descricao ?? '']));
  const imoveis = linhas.map((l) => ({ ...deLinha(l), descricao: descricao.get(l.codigo) ?? '' }));
  return { ...criarCatalogo(imoveis, equipe), indice: indiceDe(imoveis) };
});

/** Imóvel completo (todas as fotos e a descrição), para a página do anúncio. */
export const imovelCompleto = cache(async (codigo: string): Promise<Imovel | undefined> => {
  if (usaApi) return (await api<Imovel>(`/imoveis/${encodeURIComponent(codigo)}`)) ?? undefined;
  if (!usaSupabase) return (await locais()).imoveis.find((i) => i.codigo === codigo);
  const [l] = await rest<Linha[]>(`imoveis?select=*&publicado=is.true&codigo=eq.${encodeURIComponent(codigo)}&limit=1`);
  return l ? deLinha(l) : undefined;
});
