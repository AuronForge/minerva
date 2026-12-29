# Referência da API REST — Minerva by AuronForge

Todas as operações da interface Web, do MCP Remoto e do MCP Local passam pela mesma camada de API REST JSON sob `/api/*`.

---

## 1. Autenticação

As rotas autenticadas aceitam qualquer um dos 3 métodos abaixo:

| Método | Header / Cookie | Uso |
| :--- | :--- | :--- |
| **Sessão Web (OTP / OAuth / Hub)** | Cookie `minerva_session=<hmac>` | Navegador (Desktop, Tablet, Mobile) |
| **API Key Administrativa** | `Authorization: Bearer <MINERVA_API_KEY>` ou `X-API-Key: <MINERVA_API_KEY>` | MCP Local, MCP Remoto, automações e scripts |
| **Hub SSO Bearer Token** | `Authorization: Bearer hub.<hmac>` | Chamadas server-to-server ou cross-module do Hub AuronForge |

---

## 2. Saúde & Ecossistema Hub AuronForge

| Método & Rota | Auth | Descrição |
| :--- | :---: | :--- |
| `GET /api/health` | Pública | Retorna status do serviço, dialeto do banco (`sqlite`/`postgres`) e timestamp. |
| `GET /api/hub/manifest` | Pública | Manifesto do módulo Minerva para auto-descoberta do Hub AuronForge (versão, SSO, storage driver, subdomínios, templates). |
| `GET /api/hub/identity` | Opcional | Introspecção da identidade autenticada no Hub (`authenticated`, `user`, `cookieDomain`). |
| `POST /api/hub/handoff` | Autenticado | Emite token curto assinado `hub.<hmac>` (5 min) para salto SSO para outro módulo do Hub. |
| `GET /api/hub/handoff?token=...&returnTo=/` | Token `hub.` | Valida token recebido de outro módulo, cria/atualiza o usuário e define o cookie `minerva_session`. |
| `GET /api/domains/resolve?host=...&path=/` | Pública | Resolve domínio customizado de projeto ou subdomínio wildcard para `/projects/<slug>` ou `/artifacts/<slug>`. |

---

## 3. Autenticação (OTP, OAuth & Sessão)

| Método & Rota | Auth | Descrição |
| :--- | :---: | :--- |
| `GET /api/auth/providers` | Pública | Informa quais provedores estão ativos (`otp: true`, `google`, `microsoft`). |
| `GET /api/auth/session` | Opcional | Retorna `{ authenticated, user }`. |
| `POST /api/auth/session` | API Key no body | Cria sessão administrativa via `{ apiKey }`. |
| `DELETE /api/auth/session` | Opcional | Encerra a sessão limpando `minerva_session`. |
| `POST /api/auth/otp/request` | Pública | Gera e envia código OTP de 6 dígitos para `{ email }`. |
| `POST /api/auth/otp/verify` | Pública | Valida `{ email, code, name? }` e cria cookie de sessão `HttpOnly`. |
| `GET /api/auth/oauth/[provider]` | Pública | Inicia fluxo OAuth 2.0 (`google` ou `microsoft`) com proteção `state` em cookie `HttpOnly`. |
| `GET /api/auth/oauth/[provider]/callback` | Pública | Processa callback OAuth, unifica conta por e-mail e inicia sessão. |
| `GET /api/auth/api-keys` | Autenticado | Lista chaves individuais `mnv_...` (usuário vê as próprias; admin vê todas). |
| `POST /api/auth/api-keys` | Autenticado | Gera chave individual `{ name, targetEmail? }` com exibição única do segredo `mnv_...` (apenas admin gera para terceiros). |
| `DELETE /api/auth/api-keys/[id]` | Dono ou Admin | Revoga imediatamente uma chave `mnv_...` (próximo uso retorna `401`). |

---

## 4. Artefatos, Versões SemVer, Diff, Comentários & Analytics

| Método & Rota | Auth / Papel | Descrição |
| :--- | :---: | :--- |
| `GET /api/artifacts` | Opcional | Lista artefatos visíveis ao usuário. Filtros: `search`, `type`, `accessMode`, `status`, `projectSlug`, `label`, `limit`, `offset`. |
| `POST /api/artifacts` | Autenticado | Cria artefato `v1.0.0` ou nova versão SemVer (quando `slug` já existe e `allowUpdate: true`). Aceita `content` (único) ou `files[]` (multi-arquivo). Query `?source=mcp` força `status: "draft"`. |
| `GET /api/artifacts/[slug]` | Acesso ao artefato | Detalhes completos, versões visíveis e (se `owner`) permissões diretas e herdadas. |
| `PATCH /api/artifacts/[slug]` | `owner` / `editor` | Atualiza metadados (`title`, `description`, `labels`; somente `owner` altera `accessMode`, `projectSlug`, `allowMcpRead`). |
| `DELETE /api/artifacts/[slug]` | `owner` | Exclui artefato, versões, comentários, analytics e arquivos no storage. |
| `GET /api/artifacts/[slug]/versions` | Acesso ao artefato | Lista versões SemVer (somente `published` para `viewer`). |
| `POST /api/artifacts/[slug]/versions/[version]/publish` | `owner` ou criador | Promove versão `draft → published` e dispara notificação por e-mail. |
| `GET /api/artifacts/[slug]/diff?from=1.0.0&to=1.0.1` | `owner` / `editor` | Compara duas versões SemVer (resumo de arquivos/seções e diff linha-a-linha). |
| `GET /api/artifacts/[slug]/content?v=1.0.0` | `owner` / `editor` *(opt-in)* | Retorna arquivos textuais do artefato (bloqueado com `403` se `allowMcpRead = false`). |
| `POST /api/artifacts/[slug]/permissions` | `owner` | Concede permissão `{ emailOrDomain, role: "viewer" \| "editor" }` e envia convite por e-mail. |
| `DELETE /api/artifacts/[slug]/permissions?emailOrDomain=...` | `owner` | Revoga permissão direta. |
| `GET /api/artifacts/[slug]/comments` | Acesso ao artefato | Lista comentários (`?version=`, `?status=open\|resolved`, `?sectionId=`). Com `?mcp=1`, exige `allowMcpRead = true`. |
| `POST /api/artifacts/[slug]/comments` | Acesso ao artefato | Cria comentário ancorado à versão e opcionalmente `sectionId`/`sectionTitle`. |
| `PATCH /api/artifacts/[slug]/comments/[id]` | `owner` / `editor` | Altera status entre `open` e `resolved`. |
| `DELETE /api/artifacts/[slug]/comments/[id]` | `owner` / autor | Remove comentário. |
| `POST /api/artifacts/[slug]/analytics` | Acesso ao artefato | Registra evento de leitura (`view`, `section_view`, `presentation_start`, `pdf_export`). |
| `GET /api/artifacts/[slug]/analytics?days=30` | `owner` / `editor` | Retorna resumo de analytics, ranking de seções, leitores identificados e checklist pré-reunião de destinatários. |

---

## 5. Projetos, Templates, Sandbox, Open Graph & MCP

| Método & Rota | Auth / Papel | Descrição |
| :--- | :---: | :--- |
| `GET /api/projects` | Opcional | Lista projetos visíveis ao usuário (ou com artefatos públicos). |
| `POST /api/projects` | Autenticado | Cria projeto com Co-branding (`clientName`, `clientLogoUrl`, `brandColor`) e `customDomain` opcional. |
| `GET /api/projects/[slug]` | Acesso ao projeto | Detalhes do projeto, artefatos e permissões (para `owner`). |
| `PATCH /api/projects/[slug]` | `owner` | Atualiza metadados, Co-branding ou `customDomain`. |
| `DELETE /api/projects/[slug]` | `owner` | Remove projeto (mantém artefatos desvinculados). |
| `POST /api/projects/[slug]/permissions` | `owner` | Adiciona permissão herdada por e-mail ou `@domínio`. |
| `DELETE /api/projects/[slug]/permissions?emailOrDomain=...` | `owner` | Remove permissão herdada. |
| `GET /api/templates` | Pública | Lista os 4 templates oficiais AuronForge. |
| `GET /api/templates/[id]` | Pública | Retorna o Kit de Autoria IA completo (`exampleContent`, `contextMarkdown`, `promptText`). Aceita `?clientName=` e `?topic=`. |
| `GET /api/templates/[id]/download?kind=example\|context\|prompt` | Pública | Faz download direto do arquivo de exemplo (`.html`/`.md`), do contexto para IA (`<id>-contexto-ia.md`) ou do prompt (`<id>-prompt.md`). |
| `POST /api/templates/[id]/instantiate` | Autenticado | Instancia template em `Rascunho v1.0.0`. |
| `GET /api/raw/[slug]/t/[token]/[...path]` | Token assinado | Serve arquivos de artefatos HTML com `CSP: sandbox` e injeta ponte `postMessage` de seções/impressão. |
| `GET /api/og?slug=...` | Pública | Gera card dinâmico Open Graph (WhatsApp/Slack/Teams) protegendo dados de artefatos restritos. |
| `POST /api/mcp` | `MINERVA_API_KEY` | Servidor MCP Remoto (`Streamable HTTP` JSON-RPC 2.0). |
