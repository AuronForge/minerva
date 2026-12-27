# Architecture Decision Records (ADRs) — Minerva by AuronForge

Este diretório registra as decisões arquiteturais estruturantes tomadas durante a concepção e evolução do **Minerva** (`MVP` → `V1` → `V2`), preservando o contexto, os trade-offs avaliados e as consequências de cada escolha.

| ID | Título | Status | Fase |
| :--- | :--- | :---: | :---: |
| **[ADR-001](./ADR-001-sandbox-html-origem-opaca.md)** | Isolamento de Artefatos HTML/CSS/JS em Origem Opaca + Token no Path | Aceito | MVP |
| **[ADR-002](./ADR-002-curadoria-2-estados-e-semver.md)** | Curadoria em 2 Estados (`Rascunho` → `Publicado`), SemVer Imutável e Quality Gate | Aceito | MVP / V1 |
| **[ADR-003](./ADR-003-identidade-otp-oauth-e-hub-sso.md)** | Identidade Progressiva: OTP 6 Dígitos → OAuth Google/Microsoft → Hub SSO | Aceito | MVP / V1 / V2 |
| **[ADR-004](./ADR-004-mcp-hibrido-e-leitura-opt-in.md)** | MCP Híbrido (Streamable HTTP + Local `stdio`), Rascunho Padrão e Leitura Opt-In | Aceito | MVP / V1 |
| **[ADR-005](./ADR-005-banco-dual-sqlite-postgres.md)** | Persistência Dual com `node:sqlite` Nativo (Local) e PostgreSQL (Cloud) | Aceito | MVP |
| **[ADR-006](./ADR-006-storage-s3-r2-e-subdominios.md)** | Object Storage S3/R2 com AWS Signature V4 Nativa e Subdomínios no Middleware | Aceito | V2 |
