# Arquitetura da Solução — Minerva by AuronForge

Este documento descreve a arquitetura técnica do **Minerva (v2.0.0)**, suas camadas, garantias de segurança e pontos de extensão para o **Hub de Ferramentas de IA da AuronForge**.

---

## 1. Visão Geral & Topologia de Componentes

```mermaid
flowchart TB
  subgraph Clients["Clientes & Agentes"]
    Web["Browser (Desktop / Tablet / Mobile)"]
    ChatGPT["ChatGPT / Cliente MCP Remoto"]
    CLIs["Claude Code / Gemini CLI / Antigravity"]
  end

  subgraph LocalMCP["apps/mcp-local (Node.js stdio)"]
    McpLocal["MCP Local Server<br/>(publish_file, publish_directory, ...)"]
  end

  subgraph WebApp["apps/web (Next.js 15 App Router + Edge Middleware)"]
    MW["Middleware de Subdomínios<br/>(<projeto>.<base> / <slug>.a.<base>)"]
    UI["Pages & UI React 19<br/>(Biblioteca, Viewer, Projetos, Templates, /publish, /mcp)"]
    API["REST API + Hub SSO API"]
    McpRemote["MCP Remoto (/api/mcp)<br/>Streamable HTTP"]
    Raw["Raw Sandbox Server (/api/raw)<br/>CSP: sandbox + Signed Path Token"]
    Domain["Camada de Domínio<br/>(artifacts, projects, comments, analytics, quality, diff, templates, oauth, hub)"]
  end

  subgraph Shared["packages/shared"]
    Contracts["Tipos TS, Schemas Zod, SemVer, MIME, Guidelines, Templates"]
  end

  subgraph Infra["Persistência & Serviços Externos"]
    DB[("SQLite (node:sqlite WAL)<br/>ou PostgreSQL 16")]
    Storage[("Local Filesystem<br/>ou S3 / Cloudflare R2 (SigV4)")]
    Email["Resend API (OTP & Notificações)"]
    IdP["Google / Microsoft OAuth 2.0"]
  end

  Web --> MW --> UI
  Web --> Raw
  ChatGPT --> McpRemote --> Domain
  CLIs --> McpLocal --> API
  UI --> Domain
  API --> Domain
  Raw --> Storage
  Domain --> DB
  Domain --> Storage
  Domain --> Email
  Domain --> IdP
  WebApp -.-> Contracts
  LocalMCP -.-> Contracts
```

---

## 2. Estrutura do Monorepo (npm workspaces)

| Pacote | Caminho | Responsabilidade |
| :--- | :--- | :--- |
| **`@minerva/shared`** | `packages/shared/` | Contratos TypeScript, validações **Zod**, utilitários **SemVer**, MIME/path sanitization, **Guidelines AuronForge** e definições dos **4 Templates oficiais**. |
| **`@minerva/web`** | `apps/web/` | Aplicação full-stack **Next.js 15 (App Router)** + Tailwind CSS v4 + Design System *Prisma Editorial Tech*, REST API, MCP Remoto, Sandbox `/api/raw`, Edge Middleware e adaptadores DB/Storage. |
| **`@minerva/mcp-local`** | `apps/mcp-local/` | Servidor MCP `stdio` executável localmente para publicar arquivos e diretórios do disco nos CLIs de IA. |

---

## 3. Pilares Arquiteturais

### 3.1 Isolamento de Execução HTML (Segurança de Artefatos)
Artefatos HTML/CSS/JS gerados por IA contêm JavaScript arbitrário. Para impedir acesso a cookies de sessão, `localStorage` ou APIs autenticadas do Minerva:
1. O viewer renderiza o HTML em um `<iframe>` com `sandbox="allow-scripts allow-forms allow-popups allow-modals allow-downloads"` — **explicitamente sem `allow-same-origin`**.
2. O endpoint `/api/raw/[slug]/t/[token]/[...path]` responde com header `Content-Security-Policy: sandbox allow-scripts allow-forms allow-popups allow-modals allow-downloads`.
3. Como a origem opaca não envia cookies, subrecursos relativos (`./styles.css`, `./app.js`, `./data.json`, imagens) continuam funcionando em artefatos **restritos** graças a um **token HMAC-SHA256 de curta duração embutido no próprio path** (`/t/<token>/`).
4. O arquivo HTML de entrada recebe uma ponte leve e segura (`sections.ts`) que escuta apenas mensagens controladas via `postMessage`:
   - `minerva:scrollTo` — rola suavemente até o elemento `#sectionId`;
   - `minerva:activeSection` — informa ao viewer qual seção está visível no scroll (para Modo Apresentação e Analytics);
   - `minerva:print` — aciona `window.print()` dentro do iframe para exportação PDF.

*(Ver [ADR-001](../adrs/ADR-001-sandbox-html-origem-opaca.md).)*

### 3.2 Pipeline de Publicação, Curadoria & Quality Gate
```mermaid
flowchart LR
  In["Upload Web / ZIP / Template / MCP"] --> San["Sanitização de Paths & Limites"]
  San --> Infer["Inferência de Tipo & Entry File<br/>(html | markdown | mermaid | data)"]
  Infer --> Sec["Extração de Seções<br/>(H1-H3 ou data-minerva-section)"]
  Sec --> QG["Quality Gate (0-100)<br/>Segredos · Viewport · Seções · Assets · Peso"]
  QG --> Store["Persistência de Arquivos<br/>(Local FS ou S3/R2 SigV4)"]
  Store --> Ver["Versão SemVer salva em Rascunho"]
  Ver --> Approve["Aprovação (Owner ou Criador)<br/>Rascunho -> Publicado + E-mail"]
```

### 3.3 Identidade, Controle de Acesso & SSO do Hub AuronForge
- **Resolução hierárquica de papéis (`resolveArtifactRole`):**
  1. `admin` (`MINERVA_ADMIN_EMAIL` / `MINERVA_API_KEY`) ou `artifact.ownerEmail` → **`owner`**;
  2. Dono do Projeto vinculado → **`owner`**;
  3. Maior papel entre permissão direta no artefato e permissão herdada do Projeto (match exato de e-mail ou sufixo `@domínio`) → **`editor`** ou **`viewer`**;
  4. Fallback para artefatos `public` ou `unlisted` → **`viewer`**.
- **Unificação de provedores:** OTP 6 dígitos (`scrypt` + 10 min + 5 tentativas), OAuth Google, OAuth Microsoft e Hub Handoff convergem para a mesma tabela `users` (chaveada por `email` normalizado) e o mesmo cookie `HttpOnly` `minerva_session`.
- **SSO Cross-Module (`US-25`):**
  - Cookie compartilhável via `MINERVA_COOKIE_DOMAIN=.auronforge.com`;
  - Troca de identidade entre domínios/módulos via tokens curtos `hub.<hmac>` assinados com `AURONFORGE_HUB_SSO_SECRET` (`/api/hub/handoff` e `/api/hub/identity`).

### 3.4 Roteamento por Subdomínio & Object Storage S3/R2
- **Subdomínios (`src/middleware.ts` + `src/lib/domains.ts`):**
  - `<projeto>.<MINERVA_BASE_DOMAIN>/` → rewrite interno para `/projects/<projeto>`;
  - `<projeto>.<MINERVA_BASE_DOMAIN>/<artefato>` → rewrite para `/artifacts/<artefato>`;
  - `<artefato>.artifacts.<MINERVA_BASE_DOMAIN>/` → rewrite para `/artifacts/<artefato>`;
  - Domínios dedicados por projeto (`projects.custom_domain`) resolvíveis via `GET /api/domains/resolve`.
- **Storage Plugável (`src/lib/storage.ts`):**
  - Modo `local` (padrão): grava em `${MINERVA_DATA_DIR}/artifacts/<artifactId>/v<semver>/...`;
  - Modo `s3`: executa `PUT`, `GET`, `LIST (v2)` e `DELETE` com assinatura **AWS Signature V4** implementada diretamente sobre `node:crypto` + `fetch`, compatível com AWS S3, Cloudflare R2 e MinIO sem dependências externas.

### 3.5 Telemetria & Analytics Pré-Reunião (`US-26`)
- O `ArtifactViewerClient` envia eventos assíncronos (`keepalive: true`) para `POST /api/artifacts/[slug]/analytics`: `view`, `section_view` (com tempo de permanência `durationMs`), `presentation_start` e `pdf_export`.
- Leitores autenticados são identificados por `viewer_email` (cruzados com a lista de permissões diretas e herdadas para montar o checklist pré-reunião); leitores anônimos em links públicos usam apenas um fingerprint local opaco.
- A leitura agregada (`GET /api/artifacts/[slug]/analytics` e tool MCP `minerva_get_artifact_analytics`) é restrita exclusivamente a `owner` e `editor`.
