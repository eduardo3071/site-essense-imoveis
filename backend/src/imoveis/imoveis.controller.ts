import { Controller, Get, NotFoundException, Param, Query } from "@nestjs/common";
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from "@nestjs/swagger";
import { Publica } from "../comum/acesso";
import { limpar, numero } from "../comum/util";
import { rotulosIntencao } from "../catalogo/busca";
import { CatalogoService } from "../catalogo/catalogo.service";
import { type Filtros, type Imovel, type Pretensao, TIPOS, preco, urlImovel } from "../catalogo/imoveis";

const PRETENSOES = ["comprar", "alugar"] as const;
const ORDENS = ["recentes", "menor-preco", "maior-preco", "maior-area"] as const;
const pretensaoDe = (v: unknown) => (PRETENSOES.includes(v as Pretensao) ? (v as Pretensao) : undefined);

/** Cartão da lista: sem a descrição (pesada) e com o link do anúncio no site. */
const cartao = (imovel: Imovel) => {
  const { descricao: _d, ...i } = imovel;
  return { ...i, url: urlImovel(imovel) };
};

function ordenar(lista: Imovel[], ordem: Filtros["ordem"], pretensao?: Pretensao) {
  const l = [...lista];
  if (ordem === "menor-preco") l.sort((a, b) => preco(a, pretensao) - preco(b, pretensao));
  if (ordem === "maior-preco") l.sort((a, b) => preco(b, pretensao) - preco(a, pretensao));
  if (ordem === "maior-area") l.sort((a, b) => (b.areaUtil || b.areaTotal) - (a.areaUtil || a.areaTotal));
  return l;
}

@ApiTags("Imóveis (público)")
@Publica()
@Controller()
export class ImoveisController {
  constructor(private readonly catalogo: CatalogoService) {}

  @Get("catalogo")
  @ApiOperation({
    summary: "Tudo o que o site precisa para montar as páginas",
    description: "Imóveis publicados (só a foto de capa, com a descrição para a busca) e a equipe ativa. O site guarda por 5 minutos.",
  })
  async tudo() {
    const c = await this.catalogo.obter();
    return { total: c.IMOVEIS.length, atualizado: new Date(c.em).toISOString(), imoveis: c.IMOVEIS, equipe: c.EQUIPE };
  }

  @Get("imoveis")
  @ApiOperation({
    summary: "Lista de imóveis com filtros e páginas",
    description: "Com `q` (texto livre, ex.: \"casa com piscina no urupês até 600 mil\") usa a busca inteligente, como o site.",
  })
  @ApiQuery({ name: "pretensao", required: false, enum: PRETENSOES })
  @ApiQuery({ name: "tipo", required: false, enum: TIPOS.map((t) => t.slug) })
  @ApiQuery({ name: "cidade", required: false, description: "slug, ex.: mogi-das-cruzes" })
  @ApiQuery({ name: "bairro", required: false, description: "slug" })
  @ApiQuery({ name: "q", required: false })
  @ApiQuery({ name: "codigo", required: false })
  @ApiQuery({ name: "quartos", required: false, type: Number })
  @ApiQuery({ name: "vagas", required: false, type: Number })
  @ApiQuery({ name: "precoMin", required: false, type: Number })
  @ApiQuery({ name: "precoMax", required: false, type: Number })
  @ApiQuery({ name: "areaMin", required: false, type: Number })
  @ApiQuery({ name: "financiamento", required: false, type: Boolean })
  @ApiQuery({ name: "ordem", required: false, enum: ORDENS })
  @ApiQuery({ name: "pagina", required: false, type: Number })
  @ApiQuery({ name: "porPagina", required: false, type: Number, description: "1 a 60 (padrão 24)" })
  async listar(@Query() q: Record<string, string>) {
    const c = await this.catalogo.obter();
    const f: Filtros = {
      pretensao: pretensaoDe(q.pretensao),
      tipo: limpar(q.tipo, 40) || undefined,
      cidade: limpar(q.cidade, 80) || undefined,
      bairro: limpar(q.bairro, 80) || undefined,
      q: limpar(q.q, 200) || undefined,
      codigo: limpar(q.codigo, 30) || undefined,
      quartos: numero(q.quartos),
      vagas: numero(q.vagas),
      precoMin: numero(q.precoMin),
      precoMax: numero(q.precoMax),
      areaMin: numero(q.areaMin),
      financiamento: q.financiamento === "true" || q.financiamento === "1",
      ordem: ORDENS.includes(q.ordem as never) ? (q.ordem as Filtros["ordem"]) : undefined,
    };
    let achados: Imovel[];
    let entendemos: string[] = [];
    let parecidos: { nota: number; motivos: string[]; imovel: ReturnType<typeof cartao> }[] = [];
    if (f.q) {
      const base = c.buscar({ ...f, q: undefined, pretensao: undefined, ordem: undefined });
      const r = c.indice.buscar(f.q, base, f.pretensao);
      f.pretensao = r.intencao.pretensao ?? f.pretensao;
      entendemos = rotulosIntencao(r.intencao);
      parecidos = r.parecidos.map((p) => ({ nota: Math.round(p.nota * 100) / 100, motivos: p.motivos, imovel: cartao(p.i) }));
      achados = f.ordem && f.ordem !== "recentes" ? ordenar(r.exatos, f.ordem, f.pretensao) : r.exatos;
    } else achados = c.buscar(f);
    const porPagina = Math.min(60, Math.max(1, numero(q.porPagina) ?? 24));
    const paginas = Math.max(1, Math.ceil(achados.length / porPagina));
    const pagina = Math.min(Math.max(1, numero(q.pagina) ?? 1), paginas);
    return {
      titulo: c.tituloBusca(f),
      entendemos,
      total: achados.length,
      pagina,
      paginas,
      imoveis: achados.slice((pagina - 1) * porPagina, pagina * porPagina).map(cartao),
      parecidos: pagina === 1 ? parecidos : [],
    };
  }

  @Get("imoveis/:codigo")
  @ApiOperation({ summary: "Anúncio completo (todas as fotos e a descrição)" })
  @ApiParam({ name: "codigo", example: "AP0788" })
  async um(@Param("codigo") codigo: string) {
    const i = await this.catalogo.completo(limpar(codigo, 40));
    if (!i) throw new NotFoundException("Imóvel não encontrado ou não publicado.");
    return { ...i, url: urlImovel(i) };
  }

  @Get("imoveis/:codigo/parecidos")
  @ApiOperation({ summary: "Imóveis parecidos (mesmo grafo da busca inteligente)" })
  @ApiQuery({ name: "qtd", required: false, type: Number })
  async parecidos(@Param("codigo") codigo: string, @Query("qtd") qtd?: string) {
    const c = await this.catalogo.obter();
    const i = c.buscarPorCodigo(limpar(codigo, 40));
    if (!i) throw new NotFoundException("Imóvel não encontrado ou não publicado.");
    return c.indice.similares(i, Math.min(12, Math.max(1, numero(qtd) ?? 4))).map(cartao);
  }

  @Get("busca")
  @ApiOperation({
    summary: "Busca inteligente: o que foi entendido, os imóveis iguais e os mais parecidos",
    description: "Tolera erros de digitação (\"urupes\", \"piscna\") e explica as correções.",
  })
  @ApiQuery({ name: "q", example: "casa com piscina no urupês até 600 mil" })
  @ApiQuery({ name: "pretensao", required: false, enum: PRETENSOES })
  @ApiQuery({ name: "limite", required: false, type: Number, description: "máximo de imóveis iguais (padrão 24, até 100)" })
  async busca(@Query("q") q: string, @Query("pretensao") pretensao?: string, @Query("limite") limite?: string) {
    const texto = limpar(q, 200);
    const c = await this.catalogo.obter();
    const r = c.indice.buscar(texto, c.IMOVEIS, pretensaoDe(pretensao));
    const max = Math.min(100, Math.max(1, numero(limite) ?? 24));
    return {
      q: texto,
      entendemos: rotulosIntencao(r.intencao),
      correcoes: r.intencao.correcoes,
      ignoradas: r.ignoradas,
      entendeu: r.entendeu,
      intencao: r.intencao,
      total: r.exatos.length,
      exatos: r.exatos.slice(0, max).map(cartao),
      parecidos: r.parecidos.map((p) => ({ nota: Math.round(p.nota * 100) / 100, motivos: p.motivos, imovel: cartao(p.i) })),
    };
  }

  @Get("sugestoes")
  @ApiOperation({ summary: "Sugestões do campo de busca (bairros, condomínios, cidades, tipos e características)" })
  async sugestoes() {
    return (await this.catalogo.obter()).indice.sugestoes();
  }

  @Get("destaques")
  @ApiOperation({ summary: "Destaques da página inicial e os grupos \"mais buscados\"" })
  @ApiQuery({ name: "pretensao", required: false, enum: PRETENSOES })
  @ApiQuery({ name: "qtd", required: false, type: Number })
  async destaques(@Query("pretensao") pretensao?: string, @Query("qtd") qtd?: string) {
    const c = await this.catalogo.obter();
    const n = Math.min(24, Math.max(1, numero(qtd) ?? 8));
    return { imoveis: c.destaques(pretensaoDe(pretensao) ?? "comprar", n).map(cartao), maisBuscados: c.maisBuscados(12) };
  }

  @Get("cidades")
  @ApiOperation({ summary: "Cidades, bairros e condomínios com quantos imóveis há em cada um" })
  async cidades() {
    const c = await this.catalogo.obter();
    return { cidades: c.CIDADES, bairros: c.bairrosDe(), condominios: c.condominios(), tipos: TIPOS.map(({ slug, nome, plural }) => ({ slug, nome, plural })) };
  }

  @Get("equipe")
  @ApiOperation({ summary: "Corretores da página \"Nossa equipe\"" })
  async equipe() {
    return (await this.catalogo.obter()).EQUIPE;
  }
}
