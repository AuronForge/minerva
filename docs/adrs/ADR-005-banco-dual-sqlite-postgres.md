# ADR-005: Persistência Dual com `node:sqlite` Nativo (Local) e PostgreSQL (Produção)

- **Status:** Aceito
- **Fase:** MVP (mantido em V1 e V2)
- **Componentes afetados:** `apps/web/src/lib/db/adapter.ts`, `apps/web/src/lib/db/sqlite.ts`, `apps/web/src/lib/db/postgres.ts`, `apps/web/src/lib/db/index.ts`

## Contexto

O Minerva precisa subir em segundos no computador local de um desenvolvedor (especialmente em **Windows**, onde compilações nativas de `better-sqlite3` frequentemente falham por ausência de Python/Visual Studio Build Tools), mas também precisa escalar para múltiplas instâncias em nuvem usando **PostgreSQL**.

## Alternativas Consideradas

1. **Apenas PostgreSQL:** exige Docker ou servidor Postgres rodando mesmo para uso local/rápido.
2. **Prisma / Drizzle ORM com `better-sqlite3`:** adiciona etapas de geração de schema e dependência de compilação C++ nativa no Windows.
3. **Interface `DatabaseAdapter` enxuta com `node:sqlite` (built-in no Node.js 22+) + `pg` (`Pool`):** escolhida.

## Decisão

1. Definir a interface tipada `DatabaseAdapter` isolando toda a camada de domínio do dialeto SQL.
2. Usar **`node:sqlite` (`DatabaseSync`)** em modo `WAL` quando `DATABASE_URL` não estiver definida — zero binários nativos de terceiros, zero configuração local.
3. Usar **`pg` (`Pool`)** automaticamente quando `DATABASE_URL` estiver presente, aproveitando `JSONB` e `TIMESTAMPTZ`.
4. Manter migrações evolutivas idempotentes no `init()` (`PRAGMA table_info` + `ALTER TABLE` no SQLite; `ADD COLUMN IF NOT EXISTS` no PostgreSQL) para que upgrades entre MVP, V1 e V2 nunca quebrem bancos existentes.

## Consequências

- **Positivas:** `npm install && npm run dev` funciona imediatamente em Windows, macOS e Linux sem toolchain C++; transição para PostgreSQL em produção exige apenas definir `DATABASE_URL`.
- **Negativas / Trade-offs:** exige manter paridade manual entre `sqlite.ts` e `postgres.ts` a cada nova tabela ou coluna; requer Node.js 22+ para o módulo nativo `node:sqlite`.
