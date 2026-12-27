# Documentação — Minerva by AuronForge

Bem-vindo à central de documentação do **Minerva**, o módulo de publicação, curadoria e compartilhamento de artefatos gerados por IA do ecossistema **AuronForge**.

---

## 1. Documentação de Uso (Produto & Operação)

| Documento | Público-Alvo | O que você encontra |
| :--- | :--- | :--- |
| **[Guia de Uso](./usage/guia-de-uso.md)** | Criadores, Editores, Clientes | Fluxo Upload-First, Curadoria `Rascunho → Publicado`, SemVer, Diff, Quality Gate, Links de Seção, Modo Apresentação, Comentários, PDF, Templates, Projetos com Co-branding e Analytics. |
| **[Guia MCP & CLIs](./usage/guia-mcp.md)** | Desenvolvedores & Usuários de IA | Integração com Claude Code, Gemini CLI, Antigravity e ChatGPT, referência das tools MCP Remoto/Local, Guidelines AuronForge e modelo opt-in (`allowMcpRead`). |
| **[Deploy & Operação](./usage/deploy-e-operacao.md)** | DevOps & Administradores | Setup local, Docker + PostgreSQL, variáveis `.env`, envio de e-mail via Resend, OAuth Google/Microsoft, Storage S3/R2, subdomínios customizados e Hub SSO. |

---

## 2. Documentação da Solução (Produto & Engenharia)

| Documento | Escopo | O que você encontra |
| :--- | :--- | :--- |
| **[Product Discovery](./solution/discovery.md)** | Produto & Estratégia | Problema, tese, personas, JTBD, jornadas Mermaid, matriz de papéis e histórico entregue (`MVP`, `V1` e `V2`). |
| **[Roadmap do Produto](./solution/roadmap.md)** | Produto & Estratégia | Linha de base `v1.0–v2.0`, próximos horizontes (`v2.1` Produção, `v3.0` Colaboração/Sign-off, `v4.0` Multi-Tenant/Hub), matriz de priorização e KPIs ([planilha CSV](./solution/roadmap-tracker.csv)). |
| **[Arquitetura da Solução](./solution/arquitetura.md)** | Engenharia & Segurança | Estrutura do monorepo, diagramas de arquitetura, isolamento HTML em origem opaca, pipeline de publicação, SSO do Hub AuronForge e subdomínios. |
| **[Modelo de Dados](./solution/modelo-de-dados.md)** | Dados & Persistência | Diagrama ER, esquema detalhado das 9 tabelas (paridade SQLite/PostgreSQL), migrações seguras e layout de arquivos em disco/S3. |
| **[Referência da API REST](./solution/referencia-api.md)** | Integrações & Backend | Catálogo completo de rotas HTTP (`/api/auth/*`, `/api/hub/*`, `/api/artifacts/*`, `/api/projects/*`, `/api/templates/*`, `/api/domains/*`, `/api/raw/*`, `/api/mcp`). |

---

## 3. Architecture Decision Records (ADRs)

Decisões arquiteturais registradas no formato *Contexto → Decisão → Consequências*:

- **[ADR-001](./adrs/ADR-001-sandbox-html-origem-opaca.md)** — Isolamento de artefatos HTML/CSS/JS em origem opaca com tokens assinados no path e ponte `postMessage`.
- **[ADR-002](./adrs/ADR-002-curadoria-2-estados-e-semver.md)** — Curadoria em 2 estados (`Rascunho` → `Publicado`), versionamento SemVer imutável e Quality Gate automático.
- **[ADR-003](./adrs/ADR-003-identidade-otp-oauth-e-hub-sso.md)** — Identidade progressiva: OTP 6 dígitos sem senha, OAuth Google/Microsoft e SSO unificado do Hub AuronForge.
- **[ADR-004](./adrs/ADR-004-mcp-hibrido-e-leitura-opt-in.md)** — Arquitetura MCP Híbrida (Streamable HTTP + Local `stdio`), rascunho por padrão e leitura estritamente opt-in.
- **[ADR-005](./adrs/ADR-005-banco-dual-sqlite-postgres.md)** — Camada de persistência dual com `node:sqlite` nativo para uso local e PostgreSQL para produção.
- **[ADR-006](./adrs/ADR-006-storage-s3-r2-e-subdominios.md)** — Object Storage S3/R2 com AWS Signature V4 nativa (zero dependências) e roteamento por subdomínio no Edge Middleware.
