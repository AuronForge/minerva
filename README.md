# Minerva · by AuronForge

> **Publique, versione e compartilhe artefatos gerados por IA** (HTML/CSS/JS interativos, Markdown, Mermaid, CSV/JSON e Slides) em links responsivos para Desktop, Tablet e Celular/WhatsApp — com **MCP Híbrido** nativo para Claude Code, Gemini CLI, Antigravity e ChatGPT.

---

## O que o Minerva resolve

Quando você gera um dashboard HTML, uma proposta comercial ou uma análise técnica com IA, enviar arquivos soltos no WhatsApp ou subir no GitHub gera fricção. Com o Minerva, você:

- **Sobe arquivos, pastas ou `.zip`** (ou publica direto da sua IA via **MCP**) e gera um link limpo (`/artifacts/seu-artefato`).
- **Revisa em `Rascunho` antes do cliente ver** — com **Quality Gate** automático (detecta segredos vazados, viewport mobile, assets quebrados), **SemVer** (`1.0.0 → 1.0.1`) e **Diff Visual** entre versões.
- **Controla quem acessa** (`Público`, `Não-listado` ou `Restrito` por e-mail / `@domínio` com login **OTP de 6 dígitos sem senha** ou Google/Microsoft).
- **Conduz reuniões mais rápidas** com **Links diretos para seções (`#secao`)**, **Modo Apresentação (`F`)**, **Comentários por seção**, **Exportação PDF** e **Analytics pré-reunião** (quem já leu e quais seções tiveram mais atenção).

---

## Instalação Rápida (do zero em 5 minutos)

Escolha o modo que preferir: **Opção A (Local com Node.js)** para desenvolver/usar no seu computador, ou **Opção B (Docker)** para subir em servidor/VPS.

### Pré-requisitos (Opção A — Local)
- **Node.js 22 ou superior** *(obrigatório: o Minerva usa `node:sqlite` nativo, sem precisar compilar C++)*.
  Confira sua versão rodando:
  ```bash
  node -v
  # Deve retornar v22.x.x ou superior
  ```
- **npm 10+** (já acompanha o Node 22) e **Git**.

### Passo 1 — Clonar e instalar dependências

```bash
git clone https://github.com/AuronForge/minerva.git
cd minerva
npm install
```

> **Dica para Windows PowerShell:** se o Windows exibir erro de *Execution Policy* bloqueando `npm.ps1`, use `npm.cmd` no lugar de `npm` (ex.: `npm.cmd install`, `npm.cmd run dev`).  
> **Dica para redes corporativas (erro `UNABLE_TO_VERIFY_LEAF_SIGNATURE`):** defina `NODE_USE_SYSTEM_CA=1` antes do `npm install`.

### Passo 2 — Configurar o arquivo de ambiente (`apps/web/.env.local`)

> **Atenção importante (Monorepo):** ao rodar localmente com `npm run dev` ou `npm run start`, o Next.js lê o arquivo **`apps/web/.env.local`** (e **não** um `.env` na raiz). Já o Docker Compose lê `.env` na raiz.

Copie o modelo de configuração para `apps/web/.env.local`:

**macOS / Linux:**
```bash
cp .env.example apps/web/.env.local
```

**Windows (PowerShell):**
```powershell
Copy-Item .env.example apps\web\.env.local
```

Para testar localmente, **não é obrigatório preencher chaves externas** (Resend, Google, S3 ou PostgreSQL). O arquivo já vem pronto para rodar em SQLite com:
- `MINERVA_ADMIN_EMAIL=admin@auronforge.local` *(seu e-mail de dono/admin)*
- `MINERVA_API_KEY=minerva-dev-key-change-me` *(troque se quiser uma chave própria)*
- `MINERVA_DEV_OTP_PREVIEW=true` *(exibe o código OTP de 6 dígitos na tela e no terminal sem precisar de servidor de e-mail)*

### Passo 3 — Compilar e iniciar o servidor

```bash
npm run build
npm run dev
```

*(Para rodar em modo produção local em vez de desenvolvimento, troque `npm run dev` por `npm run start`.)*

Quando aparecer `✓ Ready`, abra no navegador: **`http://localhost:3000`**

### Passo 4 — Popular exemplos iniciais *(opcional, recomendado no primeiro uso)*

Com o servidor rodando em `http://localhost:3000`, abra **outro terminal** na pasta do projeto e rode:

```bash
# Se você mudou MINERVA_API_KEY no apps/web/.env.local, informe-a aqui:
MINERVA_API_KEY=minerva-dev-key-change-me npm run seed:demo
```

**No Windows PowerShell:**
```powershell
$env:MINERVA_API_KEY="minerva-dev-key-change-me"; npm.cmd run seed:demo
```

Isso cria um projeto de demonstração + 2 artefatos publicados (um **Markdown com Mermaid** e um **Dashboard HTML interativo**) para você explorar imediatamente!

### Passo 5 — Fazer o primeiro login como Admin

1. Acesse `http://localhost:3000/publish` ou `http://localhost:3000/projects`.
2. Na tela de acesso, escolha uma das duas formas:
   - **Forma mais rápida:** clique em **"Entrar com API Key administrativa"** e cole o valor de `MINERVA_API_KEY` do seu `apps/web/.env.local`.
   - **Via código OTP (como um cliente faz):** digite `admin@auronforge.local`, clique em **Enviar código**, copie o código de 6 dígitos exibido no aviso amarelo (ou no console do terminal) e confirme.

Pronto! Agora você já pode **publicar seu primeiro artefato** em `/publish`, usar um **template pronto** em `/templates` ou conectar sua IA em `/mcp`.

---

## Opção B — Instalação Rápida com Docker Compose

Ideal para rodar em servidor/VPS ou sem instalar Node.js 22 localmente:

```bash
git clone https://github.com/AuronForge/minerva.git
cd minerva
cp .env.example .env
# Edite .env na raiz (troque MINERVA_API_KEY, MINERVA_SESSION_SECRET e MINERVA_BASE_URL)
```

**Subir com SQLite (mais simples, dados persistidos no volume `minerva_data`):**
```bash
docker compose up -d --build
```

**Ou subir com PostgreSQL 16 (recomendado para produção):**
1. No `.env` da raiz, descomente `DATABASE_URL=postgresql://minerva:minerva@postgres:5432/minerva`.
2. Suba com o profile `postgres`:
```bash
docker compose --profile postgres up -d --build
```

Verifique se subiu corretamente abrindo `http://localhost:3000/api/health`.

---

## Principais Rotas da Plataforma

| URL | Para que serve |
| :--- | :--- |
| `/` | **Biblioteca:** buscar e filtrar artefatos por projeto, label, tipo, acesso e status (`Rascunho`/`Publicado`). |
| `/publish` | **Publicador Upload-First:** enviar arquivo único (`.html`, `.md`, `.mmd`, `.csv`, `.json`), pasta completa ou `.zip`. |
| `/templates` | **Galeria de Templates:** criar Proposta Comercial, Dashboard Executivo, Análise ou RFC Técnica em 1 clique. |
| `/projects` | **Projetos / Coleções:** agrupar entregas por cliente com Co-branding e herança de permissões por e-mail/domínio. |
| `/mcp` | **MCP & Chaves de Acesso:** gerar chaves individuais (`mnv_...`) para seus CLIs ou colegas e copiar snippets prontos. |
| `/artifacts/<slug>` | **Viewer do Artefato:** leitura, `#secoes`, Modo Apresentação (`F`), Comentários, PDF, Diff, Quality Gate e Analytics. |
| `/projects/<slug>` | **Portal do Projeto:** link único com todas as entregas de um cliente/iniciativa. |

---

## Mapa Completo da Documentação

Toda a documentação está organizada em [`docs/`](./docs/README.md):

### Documentação de Uso
- **[Guia de Uso Passo a Passo](./docs/usage/guia-de-uso.md)** — Tutoriais práticos: primeiro login, publicar HTML/MD/ZIP, aprovar rascunhos, restringir por e-mail/domínio, colaborar com Editores, conduzir reuniões e ler Analytics.
- **[Guia MCP & Compartilhamento com Colegas](./docs/usage/guia-mcp.md)** — Setup passo a passo no **Claude Code, Gemini CLI, Antigravity e ChatGPT**, criação de chaves individuais `mnv_...`, primeiro teste e resolução de problemas.
- **[Guia de Deploy & Operação em Produção](./docs/usage/deploy-e-operacao.md)** — VPS + Docker + HTTPS (Caddy), PostgreSQL, Resend (e-mail real), OAuth Google/Microsoft, Cloudflare R2/S3, Subdomínios e Troubleshooting.

### Documentação da Solução & Arquitetura
- **[Product Discovery](./docs/solution/discovery.md)** — Tese, personas, jornadas, regras de governança e entregas concluídas.
- **[Roadmap do Produto](./docs/solution/roadmap.md)** — Próximos horizontes (`v2.1`, `v3.0`, `v4.0`) e [planilha CSV](./docs/solution/roadmap-tracker.csv).
- **[Arquitetura da Solução](./docs/solution/arquitetura.md)** — Topologia, sandbox HTML, subdomínios, S3/R2 e SSO do Hub AuronForge.
- **[Modelo de Dados](./docs/solution/modelo-de-dados.md)** — Diagrama ER e dicionário de tabelas (SQLite/PostgreSQL).
- **[Referência da API REST](./docs/solution/referencia-api.md)** — Todos os endpoints HTTP e payloads.
- **[Decisões Arquiteturais (ADRs)](./docs/adrs/README.md)** — `ADR-001` a `ADR-006`.
