import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";

const UI = "https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.34.1";

/** Monta a aplicação Nest (servidor local e função da Vercel). */
export async function criarApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ["error", "warn"] });
  // A importação completa de imóveis (PUT /admin/imoveis) tem uns 3 MB; a Vercel aceita até 4,5 MB.
  app.useBodyParser("json", { limit: "4mb" });
  app.useBodyParser("urlencoded", { extended: false, limit: "100kb" });
  // Fotos (POST /admin/fotos): a imagem vem crua no corpo.
  app.useBodyParser("raw", { type: ["image/jpeg", "image/png", "image/webp"], limit: "4mb" });
  // Rotas públicas podem ser chamadas de qualquer site (só leitura e o formulário de contato).
  app.enableCors({ origin: true, methods: ["GET", "POST"], allowedHeaders: ["Content-Type"] });
  app.disable("x-powered-by");
  app.set("trust proxy", true);

  const config = new DocumentBuilder()
    .setTitle("API do site Essense Imóveis")
    .setDescription(
      "Backend do site público (essenseimoveis.vercel.app), em NestJS + Prisma.\n\n" +
        "**Público:** catálogo, lista com filtros, anúncio completo, busca inteligente (entende texto livre e erros de digitação), " +
        "parecidos, sugestões, equipe e o formulário de contato.\n\n" +
        "**Administração:** clique em **Authorize** e cole o `ADMIN_API_TOKEN` (campo *admin*) para ver os contatos, " +
        "publicar/tirar imóveis do site e importar a lista completa.",
    )
    .setVersion("1.0")
    .addBearerAuth({ type: "http", scheme: "bearer", description: "ADMIN_API_TOKEN" }, "admin")
    .build();
  SwaggerModule.setup("/", app, SwaggerModule.createDocument(app, config), {
    jsonDocumentUrl: "openapi.json",
    customSiteTitle: "API do site Essense",
    customCssUrl: `${UI}/swagger-ui.css`,
    customJs: [`${UI}/swagger-ui-bundle.js`, `${UI}/swagger-ui-standalone-preset.js`],
    swaggerOptions: { persistAuthorization: true, docExpansion: "none" },
  });

  await app.init();
  return app;
}
