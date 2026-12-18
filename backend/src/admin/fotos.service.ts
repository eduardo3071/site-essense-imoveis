import { BadRequestException, Injectable, InternalServerErrorException } from "@nestjs/common";
import { randomBytes } from "node:crypto";

const BALDE = "imoveis";
const TIPOS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/**
 * Fotos novas vão para o Supabase Storage do projeto Site-Essense (balde público "imoveis").
 * Precisa de SUPABASE_URL e SUPABASE_SECRET_KEY na API (nunca no site nem no portal).
 */
@Injectable()
export class FotosService {
  private get base() {
    return (process.env.SUPABASE_URL ?? "").replace(/\/$/, "");
  }
  private get chave() {
    return process.env.SUPABASE_SECRET_KEY ?? "";
  }
  configurado() {
    return Boolean(this.base && this.chave);
  }
  private cab(extra: Record<string, string> = {}) {
    return { apikey: this.chave, Authorization: `Bearer ${this.chave}`, ...extra };
  }

  async enviar(codigo: string, tipo: string, dados: Buffer) {
    if (!this.configurado()) throw new InternalServerErrorException("Configure SUPABASE_URL e SUPABASE_SECRET_KEY na API para enviar fotos.");
    const ext = TIPOS[tipo];
    if (!ext) throw new BadRequestException("Envie a foto em JPG, PNG ou WEBP.");
    if (!dados?.length) throw new BadRequestException("Foto vazia.");
    const pasta = codigo.replace(/[^A-Z0-9-]/gi, "").toUpperCase() || "SEM-CODIGO";
    const caminho = `${pasta}/${Date.now()}-${randomBytes(4).toString("hex")}.${ext}`;
    const subir = () =>
      fetch(`${this.base}/storage/v1/object/${BALDE}/${caminho}`, {
        method: "POST",
        headers: this.cab({ "Content-Type": tipo, "Cache-Control": "31536000", "x-upsert": "false" }),
        body: new Uint8Array(dados),
        signal: AbortSignal.timeout(30000),
      });
    let r = await subir();
    if (!r.ok && /bucket not found/i.test(await r.clone().text())) {
      await this.criarBalde();
      r = await subir();
    }
    if (!r.ok) throw new InternalServerErrorException(`O Storage recusou a foto (${r.status}): ${(await r.text()).slice(0, 200)}`);
    return { url: `${this.base}/storage/v1/object/public/${BALDE}/${caminho}` };
  }

  /** Apaga do Storage só fotos que estão no nosso balde (endereços de fora são só tirados do anúncio). */
  async apagar(url: string) {
    const prefixo = `${this.base}/storage/v1/object/public/${BALDE}/`;
    if (!this.configurado() || !url.startsWith(prefixo)) return false;
    const r = await fetch(`${this.base}/storage/v1/object/${BALDE}`, {
      method: "DELETE",
      headers: this.cab({ "Content-Type": "application/json" }),
      body: JSON.stringify({ prefixes: [url.slice(prefixo.length)] }),
      signal: AbortSignal.timeout(15000),
    });
    return r.ok;
  }

  /** Cria o balde público (se já existir, o Storage só recusa e nada muda). */
  async criarBalde() {
    await fetch(`${this.base}/storage/v1/bucket`, {
      method: "POST",
      headers: this.cab({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: BALDE, name: BALDE, public: true, file_size_limit: 5 * 1024 * 1024, allowed_mime_types: Object.keys(TIPOS) }),
      signal: AbortSignal.timeout(15000),
    });
  }
}
