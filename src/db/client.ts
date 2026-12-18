import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalDb = globalThis as unknown as { bizmoneySql?: ReturnType<typeof postgres> };

export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is missing in .env.local.");
  const client = globalDb.bizmoneySql ??= postgres(url, {
    max: 3, idle_timeout: 20, connect_timeout: 15, prepare: false,
  });
  return drizzle(client, { schema });
}
