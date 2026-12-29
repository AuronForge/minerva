# ADR-006: Object Storage S3/R2 com AWS Signature V4 Nativa e Subdomínios no Edge Middleware

- **Status:** Aceito
- **Fase:** V2 (Escala & Ecossistema Hub AuronForge)
- **Componentes afetados:** `apps/web/src/lib/storage.ts`, `apps/web/src/lib/domains.ts`, `apps/web/src/middleware.ts`, `apps/web/src/app/api/domains/resolve/route.ts`

## Contexto

Para operar o Minerva em escala multi-cliente e em múltiplas réplicas stateless (containers/cloud), dois requisitos surgem:
1. Os bundles versionados dos artefatos não podem depender de disco local efêmero — precisam ser persistidos em **Object Storage compatível com S3** (AWS S3, Cloudflare R2, MinIO, Spaces).
2. Clientes corporativos se beneficiam de **subdomínios dedicados** (`acme.minerva.auronforge.com` ou `portal.acme.com`) apontando diretamente para seu Portal de Projeto e entregas.

## Alternativas Consideradas

1. **Instalar `@aws-sdk/client-s3` (~40 MB de dependências transitivas):** aumenta significativamente o tempo de build, o tamanho da imagem Docker e a superfície de dependências.
2. **Assinador AWS Signature V4 enxuto sobre `node:crypto` + `fetch` nativo do Node.js 22:** cobre `PUT`, `GET`, `LIST (v2)` e `DELETE` em ~100 linhas auditáveis com **zero dependências extras**. Escolhida.
3. **Roteamento de subdomínio apenas no Nginx/Caddy:** exigiria reescrever regras de proxy para cada novo projeto. Escolhemos combinar **Next.js Edge Middleware** (para wildcards `<projeto>.<base>` e `<slug>.a.<base>`) com a API `/api/domains/resolve` (para domínios customizados por projeto no banco).

## Decisão

1. **Driver plugável em `storage.ts`:**
   - `MINERVA_STORAGE_DRIVER=local` *(padrão)* persiste em `${MINERVA_DATA_DIR}/artifacts/...`;
   - `MINERVA_STORAGE_DRIVER=s3` executa operações S3/R2 assinadas com **AWS Signature V4** (`AWS4-HMAC-SHA256`), mantendo fallback transparente para leitura local durante migrações graduais.
2. **Subdomínios no Middleware (`src/middleware.ts`):**
   - Quando `MINERVA_BASE_DOMAIN` está configurado, o middleware intercepta o header `host` (ou `x-forwarded-host`) e faz rewrite interno sem alterar a URL visível no navegador:
     - `<projeto>.<base>/` → `/projects/<projeto>`
     - `<projeto>.<base>/<artefato>` → `/artifacts/<artefato>`
     - `<artefato>.artifacts.<base>/` → `/artifacts/<artefato>`
3. **Domínio Customizado por Projeto:** coluna `projects.custom_domain` persistida em SQLite/PostgreSQL e resolvida por `GET /api/domains/resolve`, exibindo a URL dedicada nos cards de Projetos e Portais.

## Consequências

- **Positivas:** zero dependências pesadas de SDK cloud; compatibilidade validada E2E com AWS SigV4 (S3, Cloudflare R2, MinIO); subdomínios wildcard funcionando instantaneamente sem alterar proxy por cliente.
- **Negativas / Trade-offs:** o assinador S3 nativo implementa o subconjunto exato necessário ao Minerva (`PUT`/`GET`/`LIST v2`/`DELETE` até 25 MB por bundle), sem multipart upload para arquivos gigantes (fora do escopo de artefatos web/documentos).
