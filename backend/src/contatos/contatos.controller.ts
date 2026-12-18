import { Body, Controller, HttpCode, HttpException, Post, Req } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { Publica } from "../comum/acesso";
import { PrismaService } from "../comum/prisma.service";
import { URL_SITE, WHATSAPP, limpar } from "../comum/util";

type Resposta = { ok: boolean; mensagem: string; whats?: string; registrado?: { banco: boolean; crm: boolean } };
type LeadCrm = { nome: string; telefone?: string; email?: string; mensagem?: string; codigo_imovel?: string; interesse?: string; origem: string };

const ROTULOS: Record<string, string> = { tipoImovel: "Tipo", finalidade: "Quer", bairroImovel: "Bairro/cidade", valorPretendido: "Valor pretendido" };
const JANELA = 10 * 60_000;
const MAX_POR_JANELA = 8;

@ApiTags("Contatos (público)")
@Publica()
@Controller("contatos")
export class ContatosController {
  /** Limite simples por IP (por instância): evita robô enchendo a tabela de contatos. */
  private recentes = new Map<string, number[]>();

  constructor(private readonly db: PrismaService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: "Formulários do site (imóvel, fale conosco, cadastre seu imóvel)",
    description:
      "Grava o contato na tabela `leads`, envia ao CRM (se configurado) e sempre devolve o link do WhatsApp com a mensagem pronta: nenhum contato se perde.\n\n" +
      "`site` é um campo escondido (anti-robô): deve ir vazio.",
  })
  @ApiBody({
    schema: {
      type: "object",
      required: ["nome", "aceite"],
      properties: {
        nome: { type: "string", example: "Maria Silva" },
        telefone: { type: "string", example: "(11) 99999-0000" },
        email: { type: "string" },
        mensagem: { type: "string", example: "Quero visitar no sábado." },
        assunto: { type: "string", example: "contato", description: "contato | imovel | anunciar" },
        codigo: { type: "string", example: "AP0788", description: "código do imóvel, quando vem de um anúncio" },
        interesse: { type: "string", example: "compra" },
        tipoImovel: { type: "string" },
        finalidade: { type: "string" },
        bairroImovel: { type: "string" },
        valorPretendido: { type: "string" },
        aceite: { type: "boolean", example: true, description: "concorda em ser contatado" },
        site: { type: "string", description: "anti-robô: deixe vazio" },
      },
    },
  })
  async enviar(@Body() b: Record<string, unknown>, @Req() req: Request): Promise<Resposta> {
    b ??= {};
    if (limpar(b.site)) return { ok: true, mensagem: "Recebemos sua mensagem." };
    this.limitar(req);

    const nome = limpar(b.nome, 120);
    const telefone = limpar(b.telefone, 40);
    const email = limpar(b.email, 160);
    const mensagem = limpar(b.mensagem, 1500);
    const assunto = limpar(b.assunto, 60) || "contato";
    const codigo = limpar(b.codigo, 30);
    const interesse = limpar(b.interesse, 20);
    const extras = Object.keys(ROTULOS)
      .map((k) => [k, limpar(b[k], 200)] as const)
      .filter(([, v]) => v);

    if (!nome) return { ok: false, mensagem: "Escreva o seu nome." };
    if (telefone.replace(/\D/g, "").length < 10 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
      return { ok: false, mensagem: "Informe um telefone com DDD ou um e-mail válido para a gente responder." };
    if (b.aceite !== true && b.aceite !== "on" && b.aceite !== "true")
      return { ok: false, mensagem: "Marque que concorda em ser contatado pela Essense." };

    const texto = [mensagem, ...extras.map(([k, v]) => `${ROTULOS[k]}: ${v}`), codigo && `Imóvel ${codigo}: ${URL_SITE()}/imoveis?codigo=${codigo}`]
      .filter(Boolean)
      .join("\n");
    const whats = `https://wa.me/${WHATSAPP()}?text=${encodeURIComponent(
      `Olá! Sou ${nome}.${codigo ? ` Tenho interesse no imóvel ${codigo}.` : ""}${assunto === "anunciar" ? " Quero anunciar meu imóvel com a Essense." : ""}\n${texto}`,
    )}`;

    const origem = assunto === "anunciar" ? "Site - Cadastre seu imóvel" : codigo ? "Site - Imóvel" : "Site - Fale conosco";
    const lead: LeadCrm = {
      nome,
      telefone: telefone || undefined,
      email: email || undefined,
      mensagem: texto || undefined,
      codigo_imovel: codigo || undefined,
      interesse: assunto === "anunciar" ? "venda_imovel" : interesse || undefined,
      origem,
    };

    const crm = await this.enviarAoCrm(lead);
    const banco = await this.salvar(lead, assunto, crm);
    const registrado = { banco, crm };
    if (crm || banco) return { ok: true, mensagem: "Recebemos seu contato! Um corretor da Essense vai falar com você em breve.", whats, registrado };
    return { ok: true, mensagem: "Não conseguimos registrar agora. Envie a mensagem pronta no WhatsApp e a gente responde por lá.", whats, registrado };
  }

  private limitar(req: Request) {
    // Vindo do site (Next.js), o IP do visitante chega em X-Cliente-IP; sem ele, todos os envios teriam o IP do servidor do site.
    const ip = String(req.headers["x-cliente-ip"] || req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim().slice(0, 64) || "?";
    const agora = Date.now();
    const lista = (this.recentes.get(ip) ?? []).filter((t) => agora - t < JANELA);
    if (lista.length >= MAX_POR_JANELA) throw new HttpException("Muitos envios seguidos. Tente de novo em alguns minutos ou chame no WhatsApp.", 429);
    lista.push(agora);
    this.recentes.set(ip, lista);
    if (this.recentes.size > 5000) this.recentes.clear();
  }

  /** CRM (opcional): CRM_LEADS_URL + LEADS_API_TOKEN colocam o lead direto no funil. */
  private async enviarAoCrm(lead: LeadCrm) {
    const url = process.env.CRM_LEADS_URL;
    const token = process.env.LEADS_API_TOKEN;
    if (!url || !token) return false;
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(lead),
        signal: AbortSignal.timeout(10000),
      });
      return r.ok;
    } catch {
      return false;
    }
  }

  private async salvar(lead: LeadCrm, assunto: string, enviadoCrm: boolean) {
    if (!this.db.configurado()) return false;
    try {
      await this.db.lead.create({
        data: {
          assunto,
          nome: lead.nome,
          telefone: lead.telefone,
          email: lead.email,
          mensagem: lead.mensagem,
          codigoImovel: lead.codigo_imovel,
          interesse: lead.interesse,
          origem: lead.origem,
          enviadoCrm,
        },
      });
      return true;
    } catch (e) {
      console.error("Contato não gravado:", (e as Error).message.split("\n")[0]);
      return false;
    }
  }
}
