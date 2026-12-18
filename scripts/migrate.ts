import { loadEnvConfig } from "@next/env";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

async function main() {
  loadEnvConfig(process.cwd());
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("Add DATABASE_URL to .env.local first.");
  const client = postgres(url, { max: 1, prepare: false, connect_timeout: 15 });
  try {
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
    console.log("Database migrations applied.");
  } finally {
    await client.end();
  }
}

main().catch(() => {
  console.error("Migration failed. Check .env.local, database access, and the migration files.");
  process.exitCode = 1;
});
