import "dotenv/config";
import { defineConfig } from "prisma/config";

const env = (globalThis as any).process?.env ?? {};

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env.DATABASE_URL,
    shadowDatabaseUrl: env.DIRECT_URL ?? env.DATABASE_DIRECT_URL,
  },
});