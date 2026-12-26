import path from "node:path";
import { getConfig } from "../config";
import type { DatabaseAdapter } from "./adapter";
import { PostgresDatabaseAdapter } from "./postgres";
import { SqliteDatabaseAdapter } from "./sqlite";

const globalForDb = globalThis as unknown as {
  __minervaDbPromise?: Promise<DatabaseAdapter>;
};

async function createAndInitDb(): Promise<DatabaseAdapter> {
  const config = getConfig();
  const adapter: DatabaseAdapter =
    config.databaseUrl && /^postgres(ql)?:\/\//i.test(config.databaseUrl)
      ? new PostgresDatabaseAdapter(config.databaseUrl)
      : new SqliteDatabaseAdapter(path.join(config.dataDir, "minerva.db"));

  await adapter.init();
  return adapter;
}

export function getDb(): Promise<DatabaseAdapter> {
  if (!globalForDb.__minervaDbPromise) {
    globalForDb.__minervaDbPromise = createAndInitDb();
  }
  return globalForDb.__minervaDbPromise;
}

export type { DatabaseAdapter } from "./adapter";
