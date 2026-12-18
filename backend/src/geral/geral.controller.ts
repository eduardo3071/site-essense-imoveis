import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Publica } from "../comum/acesso";
import { PrismaService } from "../comum/prisma.service";

@ApiTags("Geral")
@Controller()
export class GeralController {
  constructor(private readonly db: PrismaService) {}

  @Get("saude")
  @Publica()
  @ApiOperation({ summary: "API no ar, versão publicada e configuração (sem mostrar valores)" })
  async saude() {
    let banco = "não configurado";
    let imoveis: number | undefined;
    if (this.db.configurado()) {
      try {
        imoveis = await this.db.imovel.count({ where: { publicado: true } });
        banco = "ok";
      } catch (e) {
        banco = `erro: ${(e as Error).message.split("\n")[0].slice(0, 160)}`;
      }
    }
    return {
      ok: true,
      api: "Site Essense Imóveis",
      versao: (process.env.VERCEL_GIT_COMMIT_SHA ?? "local").slice(0, 7),
      banco,
      imoveis_publicados: imoveis,
      admin_configurado: Boolean(process.env.ADMIN_API_TOKEN),
      crm_configurado: Boolean(process.env.CRM_LEADS_URL && process.env.LEADS_API_TOKEN),
      fotos_configurado: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY),
      site_configurado: Boolean(process.env.SITE_URL && process.env.REVALIDATE_TOKEN),
    };
  }
}
