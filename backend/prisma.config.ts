import { defineConfig } from "prisma/config";

// DATABASE_URL: Postgres do Supabase (projeto "Site-Essense").
// Na Vercel use a do "Transaction pooler" (porta 6543). Só a geração do cliente roda no build.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL ?? "postgresql://usuario:senha@localhost:5432/site" },
});
