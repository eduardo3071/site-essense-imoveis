import { Injectable, InternalServerErrorException, OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

/** Prisma ligado ao Postgres do Supabase, projeto "Site-Essense" (DATABASE_URL). Conexões poucas: roda em função serverless. */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    const url = process.env.DATABASE_URL ?? "";
    super({ adapter: new PrismaPg({ connectionString: url || "postgresql://sem-config@localhost:1/x", max: 3 }) });
    if (!url) console.warn("DATABASE_URL não configurada: a API não consegue acessar o banco.");
  }

  configurado() {
    return Boolean(process.env.DATABASE_URL);
  }

  exigirConfig() {
    if (!this.configurado()) throw new InternalServerErrorException("DATABASE_URL não configurada na API.");
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
