import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { PrismaService } from "../comum/prisma.service";
import { FotosService } from "./fotos.service";

const BALDE = "imoveis";
/** Tamanhos pedidos ao Google: grande para a galeria, média para os cartões (WEBP, bem mais leve que o JPG original). */
const TAMANHOS = { g: "w1600-l80-rw", m: "w640-l75-rw" } as const;
const GOOGLE = /^https:\/\/lh3\.googleusercontent\.com\/([A-Za-z0-9_-]+)/;

type Foto = { g?: string; m?: string; legenda?: string; [k: string]: unknown };

/** Identificador da foto no Google (o mesmo para todos os tamanhos), ou null se não for foto do Kenlo. */
export function chaveGoogle(url: unknown) {
  return typeof url === "string" ? (GOOGLE.exec(url)?.[1] ?? null) : null;
}

/**
 * Copia as fotos que ainda estão no Google do Kenlo (lh3.googleusercontent.com) para o Supabase Storage
 * do Site-Essense, porque elas podem sumir quando a assinatura do Kenlo for cancelada.
 * O caminho é fixo por foto (kenlo/<md5 do identificador>-g.webp), então rodar de novo não duplica nada
 * e o CRM pode apontar para a mesma cópia.
 */
@Injectable()
export class CopiaKenloService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fotos: FotosService,
  ) {}
  private balde = false;

  private get base() {
    return (process.env.SUPABASE_URL ?? "").replace(/\/$/, "");
  }
  private get chave() {
    return process.env.SUPABASE_SECRET_KEY ?? "";
  }

  caminho(chave: string, t: "g" | "m") {
    return `kenlo/${createHash("md5").update(chave).digest("hex")}-${t}.webp`;
  }
  urlPublica(chave: string, t: "g" | "m") {
    return `${this.base}/storage/v1/object/public/${BALDE}/${this.caminho(chave, t)}`;
  }

  /** Baixa um tamanho do Google e envia ao Storage. Devolve os bytes enviados. */
  private async copiarTamanho(chave: string, t: "g" | "m") {
    const r = await fetch(`https://lh3.googleusercontent.com/${chave}=${TAMANHOS[t]}`, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`Google respondeu ${r.status}`);
    const dados = new Uint8Array(await r.arrayBuffer());
    const tipo = r.headers.get("content-type")?.split(";")[0] || "image/webp";
    const s = await fetch(`${this.base}/storage/v1/object/${BALDE}/${this.caminho(chave, t)}`, {
      method: "POST",
      headers: { apikey: this.chave, Authorization: `Bearer ${this.chave}`, "Content-Type": tipo, "Cache-Control": "31536000", "x-upsert": "true" },
      body: dados,
      signal: AbortSignal.timeout(30000),
    });
    if (!s.ok) throw new Error(`Storage respondeu ${s.status}: ${(await s.text()).slice(0, 150)}`);
    return dados.length;
  }

  /** Copia as fotos (grande e média) de uma lista de identificadores, várias ao mesmo tempo. */
  async copiarChaves(chaves: string[], prazo: number) {
    if (!this.base || !this.chave) throw new InternalServerErrorException("Configure SUPABASE_URL e SUPABASE_SECRET_KEY na API.");
    if (!this.balde) {
      await this.fotos.criarBalde().catch(() => undefined);
      this.balde = true;
    }
    const ok = new Set<string>();
    const erros: Record<string, string> = {};
    let bytes = 0;
    let i = 0;
    const trabalhar = async () => {
      while (i < chaves.length && Date.now() < prazo) {
        const c = chaves[i++];
        try {
          const [a, b] = await Promise.all([this.copiarTamanho(c, "g"), this.copiarTamanho(c, "m")]);
          bytes += a + b;
          ok.add(c);
        } catch (e) {
          erros[c] = e instanceof Error ? e.message : "falhou";
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, trabalhar));
    return { ok, erros, bytes };
  }

  /**
   * Um lote: pega os próximos imóveis (pelo código, depois de `depois`) que ainda têm foto no Google,
   * copia as fotos e troca os endereços. Para em ~40 s, para caber no tempo da Vercel; devolve `proximo` para continuar.
   */
  async lote(depois = "", limiteFotos = 300) {
    const prazo = Date.now() + 40_000;
    const equipe = depois ? 0 : await this.copiarEquipe(prazo);
    const linhas = await this.prisma.imovel.findMany({
      where: { codigo: { gt: depois } },
      select: { codigo: true, fotos: true },
      orderBy: { codigo: "asc" },
      take: 60,
    });
    let proximo = depois;
    let terminou = true;
    let fotos = 0;
    let bytes = 0;
    let imoveis = 0;
    const falhas: { codigo: string; erro: string }[] = [];
    for (const l of linhas) {
      const lista = (Array.isArray(l.fotos) ? l.fotos : []) as Foto[];
      const chaves = [...new Set(lista.map((f) => chaveGoogle(f.g) ?? chaveGoogle(f.m)).filter((c): c is string => Boolean(c)))];
      if (chaves.length && fotos > 0 && (fotos + chaves.length > limiteFotos || Date.now() > prazo - 15_000)) {
        terminou = false;
        break;
      }
      if (chaves.length) {
        const r = await this.copiarChaves(chaves, prazo);
        const novas = lista.map((f) => {
          const c = chaveGoogle(f.g) ?? chaveGoogle(f.m);
          return c && r.ok.has(c) ? { ...f, g: this.urlPublica(c, "g"), m: this.urlPublica(c, "m") } : f;
        });
        if (r.ok.size) await this.prisma.imovel.update({ where: { codigo: l.codigo }, data: { fotos: novas as object[] } });
        fotos += r.ok.size;
        bytes += r.bytes;
        const erros = Object.values(r.erros);
        if (r.ok.size + erros.length < chaves.length) {
          terminou = false; // acabou o tempo no meio do imóvel: o resto dele vai no próximo lote
          break;
        }
        if (erros.length) falhas.push({ codigo: l.codigo, erro: `${erros.length} foto(s): ${erros[0]}` });
        imoveis++;
      }
      proximo = l.codigo;
    }
    const fim = terminou && linhas.length < 60;
    return { equipe, imoveis, fotos, megabytes: Math.round(bytes / 1e5) / 10, falhas, proximo: fim ? null : proximo };
  }

  /** Fotos da página Nossa equipe (no primeiro lote). */
  private async copiarEquipe(prazo: number) {
    const pessoas = (await this.prisma.equipe.findMany({ select: { id: true, foto: true } })).filter((p) => chaveGoogle(p.foto));
    if (!pessoas.length) return 0;
    const r = await this.copiarChaves(pessoas.map((p) => chaveGoogle(p.foto) as string), prazo);
    for (const p of pessoas) {
      const c = chaveGoogle(p.foto) as string;
      if (r.ok.has(c)) await this.prisma.equipe.update({ where: { id: p.id }, data: { foto: this.urlPublica(c, "m") } });
    }
    return r.ok.size;
  }

  /** Copia fotos avulsas (ex.: do CRM) e devolve o endereço novo de cada uma. */
  async copiarUrls(urls: string[]) {
    const chaves = [...new Set(urls.map(chaveGoogle).filter((c): c is string => Boolean(c)))].slice(0, 80);
    const r = await this.copiarChaves(chaves, Date.now() + 45_000);
    return {
      copiadas: Object.fromEntries([...r.ok].map((c) => [c, { g: this.urlPublica(c, "g"), m: this.urlPublica(c, "m") }])),
      erros: r.erros,
      megabytes: Math.round(r.bytes / 1e5) / 10,
    };
  }

  /** Quanto ainda falta copiar. */
  async situacao() {
    const [linhas, pessoas] = await Promise.all([
      this.prisma.imovel.findMany({ select: { fotos: true, publicado: true } }),
      this.prisma.equipe.findMany({ select: { foto: true } }),
    ]);
    let noGoogle = 0;
    let copiadas = 0;
    let imoveisPendentes = 0;
    let publicadosPendentes = 0;
    for (const l of linhas) {
      const lista = (Array.isArray(l.fotos) ? l.fotos : []) as Foto[];
      const pend = lista.filter((f) => chaveGoogle(f.g) || chaveGoogle(f.m)).length;
      noGoogle += pend;
      copiadas += lista.filter((f) => typeof f.g === "string" && f.g.includes("/object/public/imoveis/kenlo/")).length;
      if (pend) {
        imoveisPendentes++;
        if (l.publicado) publicadosPendentes++;
      }
    }
    const equipeNoGoogle = pessoas.filter((p) => chaveGoogle(p.foto)).length;
    return { imoveis: linhas.length, equipeNoGoogle, fotosNoGoogle: noGoogle, fotosCopiadas: copiadas, imoveisPendentes, publicadosPendentes };
  }
}
