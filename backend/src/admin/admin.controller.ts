import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, NotFoundException, Param, Patch, Post, Put, Query, Req } from "@nestjs/common";
import { ApiBody, ApiConsumes, ApiOperation, ApiQuery, ApiSecurity, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { PrismaService } from "../comum/prisma.service";
import { avisarSite, limpar, numero } from "../comum/util";
import { CatalogoService, paraImovel } from "../catalogo/catalogo.service";
import { normalizar } from "../catalogo/texto";
import type { Prisma } from "../generated/prisma/client";
import { CopiaKenloService } from "./copia-kenlo.service";
import { FotosService } from "./fotos.service";
import { CATEGORIAS, FINALIDADES, PREFIXOS, TIPOS_CADASTRO, paraLinha, problemas } from "./linha";

const hoje = () => new Date(new Date().toISOString().slice(0, 10));
const codigoDe = (c: string) => limpar(decodeURIComponent(c), 30).toUpperCase();
const capa = (fotos: unknown) => (Array.isArray(fotos) && fotos[0] && typeof fotos[0] === "object" ? String((fotos[0] as { m?: string; g?: string }).m || (fotos[0] as { g?: string }).g || "") : "");

/** Imóvel como o editor do portal usa: formato do site + publicado + versão (para não sobrescrever a edição de outra pessoa). */
function paraEditor(l: Awaited<ReturnType<PrismaService["imovel"]["findUnique"]>> & {}) {
  return { ...paraImovel(l), publicado: l.publicado, versao: l.updatedAt.toISOString(), url: `/imovel/${l.slug}/${l.codigo}` };
}

@ApiTags("Administração (token)")
@ApiSecurity("admin")
@Controller("admin")
export class AdminController {
  constructor(
    private readonly db: PrismaService,
    private readonly catalogo: CatalogoService,
    private readonly fotos: FotosService,
    private readonly copia: CopiaKenloService,
  ) {}

  private async mudou() {
    this.catalogo.esquecer();
    return avisarSite();
  }

  // ------------------------------------------------------------ contatos

  @Get("leads")
  @ApiOperation({ summary: "Contatos recebidos pelo site (mais recentes primeiro)" })
  @ApiQuery({ name: "desde", required: false, description: "AAAA-MM-DD" })
  @ApiQuery({ name: "semCrm", required: false, type: Boolean, description: "só os que não chegaram ao CRM" })
  @ApiQuery({ name: "pagina", required: false, type: Number })
  async leads(@Query("desde") desde?: string, @Query("semCrm") semCrm?: string, @Query("pagina") pagina?: string) {
    this.db.exigirConfig();
    const d = desde && /^\d{4}-\d{2}-\d{2}$/.test(desde) ? new Date(desde) : null;
    const where: Prisma.LeadWhereInput = {
      ...(d ? { createdAt: { gte: d } } : {}),
      ...(semCrm === "true" || semCrm === "1" ? { enviadoCrm: false } : {}),
    };
    const p = Math.max(1, numero(pagina) ?? 1);
    const [total, linhas] = await Promise.all([
      this.db.lead.count({ where }),
      this.db.lead.findMany({ where, orderBy: { createdAt: "desc" }, skip: (p - 1) * 100, take: 100 }),
    ]);
    return { total, pagina: p, paginas: Math.max(1, Math.ceil(total / 100)), leads: linhas };
  }

  // ------------------------------------------------------------ imóveis

  @Get("opcoes")
  @ApiOperation({ summary: "Listas para o editor: tipos, categorias, cidades, bairros, características e corretores" })
  async opcoes() {
    this.db.exigirConfig();
    const [lugares, caracs, condominios, equipe] = await Promise.all([
      this.db.imovel.groupBy({ by: ["cidade", "bairro"], _count: true, orderBy: [{ cidade: "asc" }, { bairro: "asc" }] }),
      this.db.$queryRaw<{ c: string; n: bigint }[]>`select c, count(*) n from imoveis, unnest(caracteristicas) c group by c order by n desc, c`,
      this.db.imovel.groupBy({ by: ["empreendimento"], where: { empreendimento: { not: "" } }, orderBy: { empreendimento: "asc" } }),
      this.db.equipe.findMany({ where: { ativo: true }, orderBy: [{ ordem: "asc" }, { nome: "asc" }], select: { nome: true, creci: true } }),
    ]);
    const cidades = [...new Set(lugares.map((l) => l.cidade).filter(Boolean))];
    return {
      tipos: TIPOS_CADASTRO,
      categorias: CATEGORIAS,
      finalidades: FINALIDADES,
      cidades,
      bairros: Object.fromEntries(cidades.map((c) => [c, lugares.filter((l) => l.cidade === c && l.bairro).map((l) => l.bairro)])),
      caracteristicas: caracs.map((c) => c.c),
      empreendimentos: condominios.map((c) => c.empreendimento),
      corretores: equipe,
    };
  }

  @Get("imoveis")
  @ApiOperation({ summary: "Imóveis do banco, inclusive os fora do site (para a tela de administração)" })
  @ApiQuery({ name: "q", required: false, description: "código, bairro, cidade, condomínio ou título" })
  @ApiQuery({ name: "situacao", required: false, enum: ["todos", "publicados", "fora", "destaques"] })
  @ApiQuery({ name: "pagina", required: false, type: Number })
  async imoveis(@Query("q") q?: string, @Query("situacao") situacao?: string, @Query("pagina") pagina?: string) {
    this.db.exigirConfig();
    const where: Prisma.ImovelWhereInput = {};
    if (situacao === "publicados") where.publicado = true;
    if (situacao === "fora") where.publicado = false;
    if (situacao === "destaques") where.destaque = true;
    const palavras = normalizar(limpar(q, 100)).split(" ").filter(Boolean);
    let linhas = await this.db.imovel.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      select: {
        codigo: true, slug: true, titulo: true, tipo: true, finalidade: true, bairro: true, cidade: true, empreendimento: true,
        valorVenda: true, valorLocacao: true, publicado: true, destaque: true, fotos: true, updatedAt: true, quartos: true,
      },
    });
    if (palavras.length)
      linhas = linhas.filter((l) => {
        const t = normalizar(`${l.codigo} ${l.bairro} ${l.cidade} ${l.empreendimento} ${l.tipo} ${l.titulo}`);
        return palavras.every((p) => t.includes(p));
      });
    const p = Math.max(1, numero(pagina) ?? 1);
    const porPagina = 30;
    return {
      total: linhas.length,
      pagina: p,
      paginas: Math.max(1, Math.ceil(linhas.length / porPagina)),
      imoveis: linhas.slice((p - 1) * porPagina, p * porPagina).map(({ fotos, valorVenda, valorLocacao, updatedAt, ...l }) => ({
        ...l,
        valorVenda: Number(valorVenda),
        valorLocacao: Number(valorLocacao),
        capa: capa(fotos),
        totalFotos: Array.isArray(fotos) ? fotos.length : 0,
        url: `/imovel/${l.slug}/${l.codigo}`,
        versao: updatedAt.toISOString(),
      })),
    };
  }

  @Get("imoveis/:codigo")
  @ApiOperation({ summary: "Imóvel completo para editar (mesmo fora do site)" })
  async imovel(@Param("codigo") codigo: string) {
    this.db.exigirConfig();
    const l = await this.db.imovel.findUnique({ where: { codigo: codigoDe(codigo) } });
    if (!l) throw new NotFoundException("Imóvel não encontrado.");
    return paraEditor(l);
  }

  @Post("imoveis")
  @ApiOperation({
    summary: "Cadastra um imóvel novo",
    description: "Sem `codigo`, a API cria o próximo do tipo (ex.: AP0790). O endereço amigável (slug) é gerado sozinho.",
  })
  @ApiBody({ schema: { type: "object", example: { tipo: "Casa", categoria: "Residencial", finalidade: "venda", valorVenda: 450000, cidade: "Suzano", bairro: "Centro", quartos: 2, publicado: false } } })
  async criar(@Body() b: Record<string, any>) {
    this.db.exigirConfig();
    b ??= {};
    const codigo = limpar(b.codigo, 30).toUpperCase() || (await this.proximoCodigo(limpar(b.tipo, 60)));
    if (await this.db.imovel.findUnique({ where: { codigo }, select: { codigo: true } })) throw new ConflictException(`Já existe um imóvel com o código ${codigo}.`);
    const linha = paraLinha({ ...b, codigo, slug: "", publicado: !!b.publicado, criadoEm: hoje().toISOString(), atualizadoEm: hoje().toISOString() });
    const faltando = linha.publicado ? problemas(linha) : [];
    if (faltando.length) throw new BadRequestException(faltando.join(" "));
    const l = await this.db.imovel.create({ data: linha });
    return { ...paraEditor(l), site: l.publicado ? await this.mudou() : "fora do site" };
  }

  @Patch("imoveis/:codigo")
  @ApiOperation({
    summary: "Muda um imóvel: tirar ou voltar ao site, destaque, valores, dados, características, fotos",
    description: "Mande só o que mudou. Com `versao` (a que veio ao abrir), a API recusa (409) se outra pessoa salvou antes.",
  })
  @ApiBody({ schema: { type: "object", example: { publicado: false } } })
  async mudarImovel(@Param("codigo") codigo: string, @Body() b: Record<string, any>) {
    this.db.exigirConfig();
    b ??= {};
    const atual = await this.db.imovel.findUnique({ where: { codigo: codigoDe(codigo) } });
    if (!atual) throw new NotFoundException("Imóvel não encontrado.");
    if (typeof b.versao === "string" && b.versao && b.versao !== atual.updatedAt.toISOString())
      throw new ConflictException({ message: "Outra pessoa salvou este imóvel enquanto você editava. Confira a versão atual.", atual: paraEditor(atual) });
    const antes = paraEditor(atual);
    const { versao: _v, codigo: _c, slug: _s, criadoEm: _cr, atualizadoEm: _a, ...mudancas } = b;
    if (!Object.keys(mudancas).length) throw new BadRequestException("Nada para mudar.");
    // Só tirar/voltar ao site ou destaque não mexe na data do anúncio (que ordena "mais recentes").
    const soSituacao = Object.keys(mudancas).every((k) => k === "publicado" || k === "destaque");
    const linha = paraLinha({ ...antes, ...mudancas, codigo: atual.codigo, slug: "", atualizadoEm: soSituacao ? antes.atualizadoEm : hoje().toISOString() });
    const faltando = linha.publicado ? problemas(linha) : [];
    if (faltando.length) throw new BadRequestException(faltando.join(" "));
    const { codigo: _x, ...dados } = linha;
    const l = await this.db.imovel.update({ where: { codigo: atual.codigo }, data: dados });
    // Fotos nossas que saíram do anúncio são apagadas do Storage.
    const ficaram = new Set(fotosDe(l.fotos));
    await Promise.all(fotosDe(atual.fotos).filter((u) => !ficaram.has(u)).map((u) => this.fotos.apagar(u).catch(() => false)));
    return { ...paraEditor(l), site: atual.publicado || l.publicado ? await this.mudou() : "fora do site" };
  }

  @Get("fotos/copiar-kenlo")
  @ApiOperation({ summary: "Quantas fotos ainda estão no Google do Kenlo e quantas já foram copiadas para o Storage" })
  situacaoCopia() {
    return this.copia.situacao();
  }

  @Post("fotos/copiar-kenlo")
  @ApiOperation({
    summary: "Copia as fotos do Google do Kenlo para o Supabase Storage, em lotes (~40 s). Chame de novo com depois = proximo até proximo vir null.",
  })
  @ApiQuery({ name: "depois", required: false, description: "código do último imóvel do lote anterior" })
  async copiarKenlo(@Query("depois") depois?: string) {
    const r = await this.copia.lote(depois ?? "");
    if (r.fotos) this.catalogo.esquecer();
    if (r.fotos && !r.proximo) await avisarSite();
    return r;
  }

  @Post("fotos/copiar-urls")
  @ApiOperation({ summary: "Copia fotos avulsas do Google do Kenlo (até 80, ex.: as do CRM) e devolve o endereço novo de cada uma" })
  @ApiBody({ schema: { type: "object", properties: { urls: { type: "array", items: { type: "string" } } } } })
  copiarUrls(@Body() corpo: { urls?: unknown }) {
    const urls = Array.isArray(corpo?.urls) ? corpo.urls.filter((u): u is string => typeof u === "string") : [];
    if (!urls.length) throw new BadRequestException("Envie { urls: [...] }.");
    return this.copia.copiarUrls(urls);
  }

  @Post("fotos")
  @HttpCode(201)
  @ApiOperation({ summary: "Envia uma foto (corpo = a imagem JPG/PNG/WEBP, até 4 MB). Devolve o endereço público." })
  @ApiConsumes("image/jpeg", "image/png", "image/webp")
  @ApiQuery({ name: "codigo", description: "código do imóvel (vira a pasta da foto)" })
  async enviarFoto(@Query("codigo") codigo: string, @Req() req: Request) {
    const tipo = String(req.headers["content-type"] ?? "").split(";")[0].trim();
    if (!Buffer.isBuffer(req.body)) throw new BadRequestException("Envie a imagem no corpo, com Content-Type image/jpeg, image/png ou image/webp.");
    return this.fotos.enviar(codigoDe(codigo ?? ""), tipo, req.body);
  }

  @Delete("imoveis/:codigo")
  @ApiOperation({ summary: "Apaga de vez um imóvel cadastrado por engano (e as fotos dele no Storage). Para vendido, use publicado = false." })
  async apagar(@Param("codigo") codigo: string) {
    this.db.exigirConfig();
    const l = await this.db.imovel.findUnique({ where: { codigo: codigoDe(codigo) } });
    if (!l) throw new NotFoundException("Imóvel não encontrado.");
    await this.db.imovel.delete({ where: { codigo: l.codigo } });
    await Promise.all(fotosDe(l.fotos).map((u) => this.fotos.apagar(u).catch(() => false)));
    return { apagado: l.codigo, site: l.publicado ? await this.mudou() : "fora do site" };
  }

  private async proximoCodigo(tipo: string) {
    const prefixo = PREFIXOS[tipo] ?? "IM";
    const r = await this.db.$queryRaw<{ n: number | null }[]>`
      select max(substring(codigo from '^[A-Z]+0*([0-9]+)')::int) n from imoveis where codigo ~ ${`^${prefixo}[0-9]+$`}`;
    return `${prefixo}${String((r[0]?.n ?? 0) + 1).padStart(4, "0")}`;
  }

  // ------------------------------------------------------------ importação e equipe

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
      await this.db.$transaction(linhas.slice(i, i + 50).map((l) => this.db.imovel.upsert({ where: { codigo: l.codigo }, create: l, update: l })));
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

/** Endereços das fotos (grande e miniatura) de um anúncio. */
function fotosDe(fotos: unknown) {
  return (Array.isArray(fotos) ? fotos : []).flatMap((f) => (f && typeof f === "object" ? [String(f.g ?? ""), String(f.m ?? "")] : [])).filter(Boolean);
}
