# Minerva · AuronForge AI Hub

**Minerva** é o primeiro módulo do **Hub de Ferramentas de IA da AuronForge** — construído para publicar, curar, versionar e compartilhar artefatos gerados por IA (**dashboards interativos HTML/CSS/JS, análises, propostas comerciais e documentações Markdown**) no desktop, tablet e celular.

## Capacidades do MVP

- **Identidade & Acesso por E-mail (OTP 6 dígitos)**: login sem senha prático no celular/WhatsApp com papéis `owner`, `editor` e `viewer` por e-mail ou `@domínio`, além de modos `public` e `unlisted`.
- **Curadoria em 2 estados (`Rascunho` → `Publicado`) & SemVer (`1.0.0`, `1.0.1`, `1.0.2`)**: publicações via MCP ou por Editores entram sempre em `Rascunho` sem afetar a versão publicada que clientes estão vendo; o criador da versão ou o Owner aprova com 1 clique.
- **Links Diretos para Seções (#1)**: funciona em Markdown (headings) **e** em dashboards HTML (`data-minerva-section` via ponte `postMessage` segura) — ideal para enviar `/a/slug#secao` no WhatsApp.
- **Modo Apresentação (#2)**: tela limpa para conduzir reuniões com navegação seção-a-seção (`←` / `→`, atalho `F`).
- **WhatsApp Open Graph & Mobile-First**: cards dinâmicos em `/api/og` sem vazar dados privados de artefatos restritos e `noindex/nofollow` por padrão.
- **Projetos / Coleções (`/p/[slug]`) + Labels**: agrupe entregas de um cliente em um único portal com herança de permissões por e-mail/domínio.
- **MCP Híbrido (Claude, Gemini, Antigravity & ChatGPT)**:
  - **MCP Remoto (`/api/mcp`)**: Streamable HTTP.
  - **MCP Local (`apps/mcp-local`)**: `stdio` com `minerva_publish_file` e `minerva_publish_directory`.
  - **Leitura opt-in por artefato**: `minerva_read_artifact_content` só funciona quando `allowMcpRead` é explicitamente ativado naquele artefato.
  - **AuronForge Guidelines Resource**: `minerva://guidelines/auronforge` + Prompt `minerva_authoring_brief`.

## Início Rápido

```bash
npm install
npm run build
npm run start
# ou em desenvolvimento:
npm run dev
```

- **Dashboard:** `http://localhost:3000`
- **Projetos / Coleções:** `http://localhost:3000/projects`
- **Publicador Web:** `http://localhost:3000/publish`
- **Guia MCP & Snippets:** `http://localhost:3000/mcp`
- **Endpoint MCP Remoto:** `http://localhost:3000/api/mcp`
- **Credenciais dev padrão** (`apps/web/.env.local`): `MINERVA_ADMIN_EMAIL=admin@auronforge.local` · `MINERVA_API_KEY=minerva-dev-key-local` (códigos OTP aparecem no log do servidor e no preview dev).

## Deploy Docker (SQLite ou PostgreSQL)

```bash
cp .env.example .env
docker compose up -d --build
# Com PostgreSQL:
docker compose --profile postgres up -d --build
```
