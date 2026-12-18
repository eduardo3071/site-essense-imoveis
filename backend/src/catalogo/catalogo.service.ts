import { Injectable } from "@nestjs/common";
import { PrismaService } from "../comum/prisma.service";
import type { Imovel as LinhaImovel } from "../generated/prisma/client";
import { criarIndice } from "./busca";
import { type Foto, type Imovel, type Pessoa, criarCatalogo } from "./imoveis";

const GUARDAR_POR = 60_000; // 1 minuto: o site já guarda 5 minutos do lado dele

const n = (v: unknown) => Number(v) || 0;
const dia = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

/** Linha do banco (Prisma) -> formato usado pelo site (lib/imoveis.ts). */
export function paraImovel(l: LinhaImovel, soCapa = false): Imovel {
  const fotos = (Array.isArray(l.fotos) ? l.fotos : []) as Foto[];
  return {
    codigo: l.codigo,
    slug: l.slug,
    titulo: l.titulo,
    tipo: l.tipo,
    categoria: l.categoria,
    finalidade: (["venda", "locacao", "ambos"].includes(l.finalidade) ? l.finalidade : "venda") as Imovel["finalidade"],
    valorVenda: n(l.valorVenda),
    valorLocacao: n(l.valorLocacao),
    condominio: n(l.condominio),
    iptu: n(l.iptu),
    cidade: l.cidade,
    bairro: l.bairro,
    uf: l.uf || "SP",
    empreendimento: l.empreendimento,
    areaUtil: n(l.areaUtil),
    areaTotal: n(l.areaTotal),
    quartos: l.quartos,
    suites: l.suites,
    banheiros: l.banheiros,
    vagas: l.vagas,
    descricao: l.descricao,
    caracteristicas: l.caracteristicas,
    aceitaFinanciamento: l.aceitaFinanciamento,
    aceitaPermuta: l.aceitaPermuta,
    fgts: l.fgts,
    destaque: l.destaque,
    fotos: soCapa ? fotos.slice(0, 1) : fotos,
    totalFotos: fotos.length,
    corretor: l.corretorNome ? { nome: l.corretorNome, creci: l.corretorCreci ?? "" } : null,
    atualizadoEm: dia(l.atualizadoEm),
    criadoEm: dia(l.criadoEm),
  };
}

type Carregado = ReturnType<typeof criarCatalogo> & { indice: ReturnType<typeof criarIndice>; em: number };

/**
 * Catálogo em memória: todos os imóveis publicados (só a capa) e a equipe ativa,
 * com o índice da busca inteligente. Recarrega a cada minuto ou quando o /admin muda algo.
 */
@Injectable()
export class CatalogoService {
  private atual: Carregado | null = null;
  private carregando: Promise<Carregado> | null = null;

  constructor(private readonly db: PrismaService) {}

  async obter() {
    if (this.atual && Date.now() - this.atual.em < GUARDAR_POR) return this.atual;
    this.carregando ??= this.carregar().finally(() => (this.carregando = null));
    return (this.atual = await this.carregando);
  }

  esquecer() {
    this.atual = null;
  }

  private async carregar(): Promise<Carregado> {
    this.db.exigirConfig();
    const [linhas, pessoas] = await Promise.all([
      this.db.imovel.findMany({ where: { publicado: true }, orderBy: [{ atualizadoEm: { sort: "desc", nulls: "last" } }, { codigo: "asc" }] }),
      this.db.equipe.findMany({ where: { ativo: true }, orderBy: [{ ordem: "asc" }, { nome: "asc" }] }),
    ]);
    const imoveis = linhas.map((l) => paraImovel(l, true));
    const equipe: Pessoa[] = pessoas.map((p) => ({ nome: p.nome, creci: p.creci, cargo: p.cargo, foto: p.foto }));
    return { ...criarCatalogo(imoveis, equipe), indice: criarIndice(imoveis), em: Date.now() };
  }

  /** Imóvel completo (todas as fotos), só se estiver publicado. Aceita o sufixo dos links antigos do Kenlo. */
  async completo(codigo: string) {
    this.db.exigirConfig();
    const c = decodeURIComponent(codigo).toUpperCase().trim();
    for (const tentativa of [c, c.split("-")[0]]) {
      const l = await this.db.imovel.findFirst({ where: { codigo: { equals: tentativa, mode: "insensitive" }, publicado: true } });
      if (l) return paraImovel(l);
    }
    return undefined;
  }
}
