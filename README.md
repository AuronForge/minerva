# Minerva · by AuronForge

> **Publicação, curadoria, versionamento e compartilhamento de artefatos gerados por IA** — o primeiro módulo fundacional do **Hub de Ferramentas de IA da AuronForge**.

O **Minerva** transforma artefatos gerados por IA (**dashboards HTML/CSS/JS interativos, propostas comerciais, análises em Markdown, diagramas Mermaid `.mmd`, tabelas `.csv`/`.json` e decks de slides**) em entregas vivas, responsivas (Desktop, Tablet e Mobile/WhatsApp), governadas por e-mail e prontas para acelerar reuniões de decisão.

---

## Principais Capacidades (v2.0.0)

| Pilar | Capacidades Entregues |
| :--- | :--- |
| **Publicação & Formatos** | Upload-First de arquivo único, pasta completa ou `.zip` (descompactado no navegador); suporte nativo a **HTML/CSS/JS**, **Markdown (GFM + Mermaid + Slides `---`)**, **Mermaid (`.mmd`)** e **Dados (`.csv`/`.tsv`/`.json`)**. |
| **Curadoria & Qualidade** | Fluxo simples de 2 estados (**`Rascunho` → `Publicado`**), versionamento **SemVer** colaborativo (`1.0.0` → `1.0.1` → `1.0.2`), **Diff Visual** entre versões e **Quality Gate** automático (0–100) com detecção de segredos vazados, viewport mobile, seções e referências quebradas. |
| **Experiência de Reunião** | **Links diretos para seções** (`#secao` em Markdown e HTML sandboxed), **Modo Apresentação** (`F`, `←`/`→` e modo Deck de Slides), **Comentários ancorados por seção/versão** (`Aberto`/`Resolvido`), **Exportação PDF Executiva** e **Open Graph** para WhatsApp. |
| **Identidade, Projetos & Escala** | Acesso `public`, `unlisted` e `restricted` por e-mail ou `@domínio` (`owner`, `editor`, `viewer`), login sem senha **OTP 6 dígitos** + **OAuth Google/Microsoft**, **Projetos com Co-branding** (logo + cor) e herança de permissões, **Notificações por e-mail**, **SSO Unificado do Hub AuronForge**, **Analytics de leitura por seção**, **Galeria de Templates** e **Subdomínios customizados + Storage S3/R2**. |
| **MCP Híbrido Nativo** | **MCP Remoto** (`Streamable HTTP` em `/api/mcp` para ChatGPT e clientes remotos) + **MCP Local** (`stdio` em `apps/mcp-local` para Claude Code, Gemini CLI e Antigravity), publicação sempre em `Rascunho`, leitura de conteúdo/comentários estritamente **opt-in** (`allowMcpRead`) e **Guidelines AuronForge** via MCP Resource/Prompt. |

---

## Início Rápido

### Pré-requisitos
- **Node.js 22+** (usa `node:sqlite` nativo — sem compilação C++ necessária)
- **npm 10+**

### Rodando localmente

```bash
npm install
npm run build
npm run dev
```

Acesse:
- **Biblioteca / Dashboard:** `http://localhost:3000`
- **Projetos / Coleções:** `http://localhost:3000/projects`
- **Galeria de Templates:** `http://localhost:3000/templates`
- **Publicador (Upload-First):** `http://localhost:3000/publish`
- **Guia MCP & Snippets:** `http://localhost:3000/mcp`
- **Endpoint MCP Remoto:** `http://localhost:3000/api/mcp`

> **Ambiente de desenvolvimento padrão:** `MINERVA_ADMIN_EMAIL=admin@auronforge.local`, `MINERVA_API_KEY=minerva-dev-key-local` e `MINERVA_DEV_OTP_PREVIEW=true` (códigos OTP de 6 dígitos são exibidos no log do servidor e no preview dev da tela de login).

### Rodando com Docker

```bash
cp .env.example .env
# SQLite persistido em volume Docker:
docker compose up -d --build
# Ou com PostgreSQL 16:
docker compose --profile postgres up -d --build
```

---

## Mapa da Documentação

Toda a documentação técnica, funcional e de produto está organizada em [`docs/`](./docs/README.md):

### Documentação de Uso
- **[Guia de Uso do Minerva](./docs/usage/guia-de-uso.md)** — Como publicar, curar versões SemVer, usar Quality Gate, Diff, Comentários, PDF, Apresentação, Templates, Projetos/Co-branding e Analytics pré-reunião.
- **[Guia de Integração MCP & CLIs](./docs/usage/guia-mcp.md)** — Configuração passo a passo no **Claude Code, Gemini CLI, Antigravity e ChatGPT**, catálogo completo de tools, resources e prompts.
- **[Guia de Deploy & Operação](./docs/usage/deploy-e-operacao.md)** — Variáveis de ambiente, Docker + PostgreSQL, Resend, OAuth Google/Microsoft, Storage S3/R2, Subdomínios customizados e SSO do Hub AuronForge.

### Documentação da Solução
- **[Product Discovery](./docs/solution/discovery.md)** — Visão, dores, personas, JTBD, jornadas de uso, governança e entregas concluídas.
- **[Roadmap do Produto](./docs/solution/roadmap.md)** — Linha de base entregue (`v1.0`–`v2.0`) e próximos horizontes estratégicos (`v2.1`, `v3.0` e `v4.0` no Hub AuronForge).
- **[Arquitetura da Solução](./docs/solution/arquitetura.md)** — Visão de componentes, fluxos de segurança, sandbox HTML em origem opaca, subdomínios, storage S3/R2 e integração com o Hub AuronForge.
- **[Modelo de Dados & Persistência](./docs/solution/modelo-de-dados.md)** — Diagrama ER, dicionário das tabelas (SQLite/PostgreSQL), versionamento SemVer e persistência de bundles.
- **[Referência da API REST](./docs/solution/referencia-api.md)** — Endpoints, autenticação, payloads e códigos de resposta.

### Decisões Arquiteturais (ADRs)
- **[Índice de ADRs](./docs/adrs/README.md)** — Registro estruturado das 6 decisões arquiteturais centrais do Minerva (`ADR-001` a `ADR-006`).
