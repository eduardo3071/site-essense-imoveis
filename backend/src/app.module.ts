import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AdminController } from "./admin/admin.controller";
import { CopiaKenloService } from "./admin/copia-kenlo.service";
import { FotosService } from "./admin/fotos.service";
import { CatalogoService } from "./catalogo/catalogo.service";
import { AcessoGuard } from "./comum/acesso";
import { PrismaService } from "./comum/prisma.service";
import { ContatosController } from "./contatos/contatos.controller";
import { GeralController } from "./geral/geral.controller";
import { ImoveisController } from "./imoveis/imoveis.controller";

@Module({
  controllers: [GeralController, ImoveisController, ContatosController, AdminController],
  providers: [PrismaService, CatalogoService, FotosService, CopiaKenloService, { provide: APP_GUARD, useClass: AcessoGuard }],
})
export class AppModule {}
