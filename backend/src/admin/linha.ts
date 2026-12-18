import { BadRequestException } from "@nestjs/common";
import { limpar } from "../comum/util";
import { TIPOS, slug } from "../catalogo/imoveis";
import type { Prisma } from "../generated/prisma/client";

export const FINALIDADES = ["venda", "locacao", "ambos"];
/** Todos os tipos que o site sabe agrupar (Apartamento, Casa, Sobrado...). */
export const TIPOS_CADASTRO = TIPOS.flatMap((t) => t.inclui);
export const CATEGORIAS = ["Residencial", "Comercial", "Industrial", "Rural"];

/** Prefixo do código por tipo (o mesmo padrão do Kenlo: AP0788, SO0541...). */
export const PREFIXOS: Record<string, string> = {
  Apartamento: "AP", "Apartamento Duplex": "AD", Cobertura: "CO", Studio: "ST", Loft: "LF", Casa: "CA", Sobrado: "SO",
  Terreno: "TE", Chácara: "CH", Sítio: "SI", Fazenda: "FA", Salão: "SL", Loja: "LJ", Sala: "SA", Galpão: "GA", Prédio: "PR",
};

const dataOuNulo = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? new Date(v.slice(0, 10)) : null);
const num = (v: unknown, max = 1e10) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0;
};
const inteiro = (v: unknown) => Math.trunc(num(v, 999));

export const fotosValidas = (v: unknown) =>
  (Array.isArray(v) ? v : [])
    .filter((f) => f && typeof f === "object" && typeof f.g === "string" && /^(https:\/\/|http:\/\/localhost[:/])/.test(f.g))
    .slice(0, 80)
    .map((f) => ({ g: String(f.g).slice(0, 600), m: String(f.m || f.g).slice(0, 600), legenda: limpar(f.legenda, 200) }));

/** Endereço amigável do anúncio, como o site gera: "casa-suzano-2-quartos-146-m". */
export const slugDe = (i: { tipo: string; cidade: string; quartos: number; areaUtil: number; areaTotal: number }) => {
  const area = i.areaUtil || i.areaTotal;
  return slug(`${i.tipo} ${i.cidade} ${i.quartos ? `${i.quartos} quartos` : ""} ${area ? `${Math.round(area)} m` : ""}`) || "imovel";
};

/** Título quando o colaborador não escreve um: "Casa à venda com 2 quartos no Centro, Suzano/SP". */
export function tituloDe(i: { tipo: string; finalidade: string; quartos: number; bairro: string; cidade: string; uf: string }) {
  const oque = i.finalidade === "locacao" ? "para alugar" : i.finalidade === "ambos" ? "à venda ou para alugar" : "à venda";
  const quartos = i.quartos ? ` com ${i.quartos} ${i.quartos > 1 ? "quartos" : "quarto"}` : "";
  const onde = i.bairro ? ` em ${i.bairro}${i.cidade ? `, ${i.cidade}/${i.uf || "SP"}` : ""}` : i.cidade ? ` em ${i.cidade}/${i.uf || "SP"}` : "";
  return `${i.tipo} ${oque}${quartos}${onde}`;
}

/** Imóvel no formato do site (data/imoveis.json ou o editor do portal) -> colunas do banco. Só campos públicos. */
export function paraLinha(i: Record<string, any>): Prisma.ImovelCreateInput {
  const codigo = limpar(i.codigo, 30).toUpperCase();
  if (!/^[A-Z0-9-]{3,30}$/.test(codigo)) throw new BadRequestException(`Código inválido: "${codigo}". Use letras e números (ex.: AP0788).`);
  const linha = {
    codigo,
    titulo: limpar(i.titulo, 300),
    tipo: limpar(i.tipo, 60),
    categoria: limpar(i.categoria, 60),
    finalidade: FINALIDADES.includes(i.finalidade) ? i.finalidade : "venda",
    valorVenda: num(i.valorVenda),
    valorLocacao: num(i.valorLocacao),
    condominio: num(i.condominio),
    iptu: num(i.iptu),
    cidade: limpar(i.cidade, 100),
    bairro: limpar(i.bairro, 100),
    uf: limpar(i.uf, 2).toUpperCase() || "SP",
    empreendimento: limpar(i.empreendimento, 150),
    areaUtil: num(i.areaUtil, 1e8),
    areaTotal: num(i.areaTotal, 1e8),
    quartos: inteiro(i.quartos),
    suites: inteiro(i.suites),
    banheiros: inteiro(i.banheiros),
    vagas: inteiro(i.vagas),
    descricao: typeof i.descricao === "string" ? i.descricao.replace(/\r\n?/g, "\n").slice(0, 20000) : "",
    caracteristicas: [...new Set<string>((Array.isArray(i.caracteristicas) ? i.caracteristicas : []).map((c: unknown) => limpar(c, 80)).filter(Boolean))].slice(0, 80),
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
  if (!linha.titulo && linha.tipo) linha.titulo = tituloDe(linha);
  return { ...linha, slug: limpar(i.slug, 200) || slugDe(linha) };
}

/** Confere o que o colaborador precisa preencher antes de o anúncio ir para o site. */
export function problemas(l: Prisma.ImovelCreateInput) {
  const p: string[] = [];
  if (!l.tipo) p.push("Escolha o tipo do imóvel.");
  if (!l.cidade || !l.bairro) p.push("Informe a cidade e o bairro.");
  if (l.finalidade !== "locacao" && !Number(l.valorVenda)) p.push("Informe o valor de venda (ou mude a finalidade para locação).");
  if (l.finalidade !== "venda" && !Number(l.valorLocacao)) p.push("Informe o valor do aluguel (ou mude a finalidade para venda).");
  return p;
}
