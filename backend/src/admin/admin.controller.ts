import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiQuery, ApiSecurity, ApiTags } from "@nestjs/swagger";
import { PrismaService } from "../comum/prisma.service";
import { avisarSite, limpar, numero } from "../comum/util";
import { CatalogoService } from "../catalogo/catalogo.service";
import type { Prisma } from "../generated/prisma/client";

const FINALIDADES = ["venda", "locacao", "ambos"];
const dataOuNulo = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? new Date(v.slice(0, 10)) : null);
const fotosValidas = (v: unknown) =>
  (Array.isArray(v) ? v : [])
    .filter((f) => f && typeof f === "object" && typeof (f as { g?: unknown }).g === "string")
    .map((f) => ({ g: String(f.g), m: String(f.m ?? f.g), legenda: String(f.legenda ?? "").slice(0, 200) }));

/** Imóvel no formato do site (data/imoveis.json) -> colunas do banco. Só campos públicos. */
function paraLinha(i: Record<string, any>): Prisma.ImovelCreateInput {
  const codigo = limpar(i.codigo, 30).toUpperCase();
  if (!codigo || !i.slug) throw new BadRequestException(`Imóvel sem código ou slug: ${JSON.stringify(i).slice(0, 80)}`);
  return {
    codigo,
    slug: limpar(i.slug, 200),
    titulo: limpar(i.titulo, 300),
    tipo: limpar(i.tipo, 60),
    categoria: limpar(i.categoria, 60),
    finalidade: FINALIDADES.includes(i.finalidade) ? i.finalidade : "venda",
    valorVenda: Number(i.valorVenda) || 0,
    valorLocacao: Number(i.valorLocacao) || 0,
    condominio: Number(i.condominio) || 0,
    iptu: Number(i.iptu) || 0,
    cidade: limpar(i.cidade, 100),
    bairro: limpar(i.bairro, 100),
    uf: limpar(i.uf, 2) || "SP",
    empreendimento: limpar(i.empreendimento, 150),
    areaUtil: Number(i.areaUtil) || 0,
    areaTotal: Number(i.areaTotal) || 0,
    quartos: Math.trunc(Number(i.quartos) || 0),
    suites: Math.trunc(Number(i.suites) || 0),
    banheiros: Math.trunc(Number(i.banheiros) || 0),
    vagas: Math.trunc(Number(i.vagas) || 0),
    descricao: typeof i.descricao === "string" ? i.descricao.slice(0, 20000) : "",
    caracteristicas: Array.isArray(i.caracteristicas) ? i.caracteristicas.map((c: unknown) => limpar(c, 80)).filter(Boolean) : [],
    aceitaFinanciamento: !!i.aceitaFinanciamento,
    aceitaPermuta: !!i.aceitaPermuta,
    fgts: !!i.fgts,
    destaque: !!i.destaque,
    fotos: fotosValidas(i.fotos),
    corretorNome: i.corretor?.nome ? limpar(i.corretor.nome, 120) : null,
    corretorCreci: i.corretor?.nome ? limpar(i.corretor.creci, 40) : null,
    publicado: i.publicado === undefined ? true : !!i.publicado,
    atualizadoEm: dataOuNulo(i.atualizadoEm),
    criadoEm: dataOuNulo(i.criadoEm),
  };
}

@ApiTags("Administração (token)")
@ApiSecurity("admin")
@Controller("admin")
export class AdminController {
  constructor(
    private readonly db: PrismaService,
    private readonly catalogo: CatalogoService,
  ) {}

  private async mudou() {
    this.catalogo.esquecer();
    return avisarSite();
  }

  @Get("leads")
  @ApiOperation({ summary: "Contatos recebidos pelo site (mais recentes primeiro)" })
  @ApiQuery({ name: "desde", required: false, description: "AAAA-MM-DD" })
  @ApiQuery({ name: "semCrm", required: false, type: Boolean, description: "só os que não chegaram ao CRM" })
  @ApiQuery({ name: "pagina", required: false, type: Number })
  async leads(@Query("desde") desde?: string, @Query("semCrm") semCrm?: string, @Query("pagina") pagina?: string) {
    this.db.exigirConfig();
    const where: Prisma.LeadWhereInput = {
      ...(dataOuNulo(desde) ? { createdAt: { gte: dataOuNulo(desde)! } } : {}),
      ...(semCrm === "true" || semCrm === "1" ? { enviadoCrm: false } : {}),
    };
    const p = Math.max(1, numero(pagina) ?? 1);
    const [total, linhas] = await Promise.all([
      this.db.lead.count({ where }),
      this.db.lead.findMany({ where, orderBy: { createdAt: "desc" }, skip: (p - 1) * 100, take: 100 }),
    ]);
    return { total, pagina: p, paginas: Math.max(1, Math.ceil(total / 100)), leads: linhas };
  }

  @Get("imoveis")
  @ApiOperation({ summary: "Todos os imóveis do banco, inclusive os não publicados (resumo)" })
  async imoveis() {
    this.db.exigirConfig();
    return this.db.imovel.findMany({
      select: { codigo: true, titulo: true, bairro: true, cidade: true, publicado: true, destaque: true, valorVenda: true, valorLocacao: true, atualizadoEm: true },
      orderBy: { codigo: "asc" },
    });
  }

  @Patch("imoveis/:codigo")
  @ApiOperation({ summary: "Muda um imóvel: publicar/tirar do site, destaque, valores, título, descrição" })
  @ApiBody({
    schema: {
      type: "object",
      example: { publicado: false },
      properties: {
        publicado: { type: "boolean" },
        destaque: { type: "boolean" },
        valorVenda: { type: "number" },
        valorLocacao: { type: "number" },
        condominio: { type: "number" },
        iptu: { type: "number" },
        titulo: { type: "string" },
        descricao: { type: "string" },
      },
    },
  })
  async mudarImovel(@Param("codigo") codigo: string, @Body() b: Record<string, unknown>) {
    this.db.exigirConfig();
    b ??= {};
    const data: Prisma.ImovelUpdateInput = {};
    for (const k of ["publicado", "destaque"] as const) if (typeof b[k] === "boolean") data[k] = b[k] as boolean;
    for (const k of ["valorVenda", "valorLocacao", "condominio", "iptu"] as const)
      if (b[k] !== undefined) {
        const v = Number(b[k]);
        if (!Number.isFinite(v) || v < 0) throw new BadRequestException(`${k} precisa ser um número positivo.`);
        data[k] = v;
      }
    if (typeof b.titulo === "string") data.titulo = limpar(b.titulo, 300);
    if (typeof b.descricao === "string") data.descricao = b.descricao.slice(0, 20000);
    if (!Object.keys(data).length) throw new BadRequestException("Nada para mudar.");
    const existe = await this.db.imovel.findUnique({ where: { codigo: limpar(codigo, 30).toUpperCase() }, select: { codigo: true } });
    if (!existe) throw new NotFoundException("Imóvel não encontrado.");
    const i = await this.db.imovel.update({ where: { codigo: existe.codigo }, data, select: { codigo: true, publicado: true, destaque: true, titulo: true } });
    return { ...i, site: await this.mudou() };
  }

  @Put("imoveis")
  @ApiOperation({
    summary: "Importa a lista completa de imóveis (formato de data/imoveis.json)",
    description: "Cria ou atualiza cada imóvel e tira do site os que não vieram na lista (não apaga). Substitui o antigo `npm run enviar`.",
  })
  @ApiBody({ schema: { type: "array", items: { type: "object" } } })
  async importar(@Body() lista: unknown) {
    this.db.exigirConfig();
    if (!Array.isArray(lista) || !lista.length) throw new BadRequestException("Envie a lista de imóveis (array não vazio).");
    const linhas = lista.map((i) => paraLinha(i as Record<string, any>));
    const codigos = new Set(linhas.map((l) => l.codigo));
    if (codigos.size !== linhas.length) throw new BadRequestException("Há códigos repetidos na lista.");
    for (let i = 0; i < linhas.length; i += 50) {
      await this.db.$transaction(
        linhas.slice(i, i + 50).map((l) => this.db.imovel.upsert({ where: { codigo: l.codigo }, create: l, update: l })),
      );
    }
    const tirados = await this.db.imovel.updateMany({ where: { codigo: { notIn: [...codigos] }, publicado: true }, data: { publicado: false } });
    return { gravados: linhas.length, tiradosDoSite: tirados.count, site: await this.mudou() };
  }

  @Put("equipe")
  @ApiOperation({ summary: "Substitui a equipe do site (a ordem da lista é a ordem na página)", description: "Quem não vier na lista fica inativo." })
  @ApiBody({ schema: { type: "array", items: { type: "object", example: { nome: "Fulano", creci: "123456-F", cargo: "Corretor", foto: "" } } } })
  async equipe(@Body() lista: unknown) {
    this.db.exigirConfig();
    if (!Array.isArray(lista) || !lista.length) throw new BadRequestException("Envie a lista da equipe (array não vazio).");
    const pessoas = lista.map((p: any, ordem) => ({
      nome: limpar(p?.nome, 120),
      creci: limpar(p?.creci, 40),
      cargo: limpar(p?.cargo, 60) || "Corretor",
      foto: limpar(p?.foto, 500),
      ordem,
      ativo: true,
    }));
    if (pessoas.some((p) => !p.nome)) throw new BadRequestException("Todo mundo precisa de nome.");
    await this.db.$transaction([
      ...pessoas.map((p) => this.db.equipe.upsert({ where: { nome: p.nome }, create: p, update: p })),
      this.db.equipe.updateMany({ where: { nome: { notIn: pessoas.map((p) => p.nome) } }, data: { ativo: false } }),
    ]);
    return { ativos: pessoas.length, site: await this.mudou() };
  }

  @Post("revalidar")
  @ApiOperation({ summary: "Recarrega o catálogo da API e pede para o site atualizar as páginas agora" })
  async revalidar() {
    return { site: await this.mudou() };
  }
}
