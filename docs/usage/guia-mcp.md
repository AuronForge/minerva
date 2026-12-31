# Guia MCP & Compartilhamento com Colegas — Minerva by AuronForge

O **Minerva** possui suporte nativo a **MCP (Model Context Protocol)** em dois modos simultâneos:
- **MCP Local (`stdio`)** — ideal para **Claude Code, Gemini CLI, Antigravity e Cursor** publicarem arquivos e pastas inteiras direto do disco.
- **MCP Remoto (`Streamable HTTP` em `/api/mcp`)** — ideal para **ChatGPT**, clientes remotos e colegas que não querem instalar nada localmente.

---

## 1. Passo a Passo: Conectar sua própria IA em 3 minutos

### Passo 1 — Garantir que o Minerva está rodando e compilado
Se você vai usar o **MCP Local (`stdio`)**, compile o pacote `mcp-local` uma vez:

**macOS / Linux:**
```bash
npm run build --workspace=@minerva/shared
npm run build --workspace=@minerva/mcp-local
```

**Windows (PowerShell):**
```powershell
npm.cmd run build --workspace=@minerva/shared
npm.cmd run build --workspace=@minerva/mcp-local
```

Verifique se o arquivo `apps/mcp-local/dist/index.js` foi criado.

### Passo 2 — Gerar uma chave de acesso individual (`mnv_...`)
1. Abra o Minerva no navegador (ex.: `http://localhost:4302/mcp`) e certifique-se de estar logado.
2. Clique em **Testar Conexão & Status MCP** para confirmar que o servidor está online.
3. Na seção **Chaves de Acesso MCP (Pessoais & Colegas)**:
   - Informe um nome (ex.: `Meu Antigravity` ou `Notebook Trabalho`);
   - Clique em **Gerar Chave**.
4. A chave `mnv_...` aparece uma única vez **e preenche automaticamente todos os snippets abaixo** na página `/mcp`.

### Passo 3 — Registrar no seu CLI / Assistente de IA

> **Importante:** no MCP Local (`stdio`), use sempre o **caminho absoluto** até `apps/mcp-local/dist/index.js` (com barras normais `/` mesmo no Windows, ex.: `C:/Users/seu-usuario/minerva/apps/mcp-local/dist/index.js`). A página `/mcp` já calcula esse caminho automaticamente para você!

#### Antigravity / Claude Desktop / Cursor (`mcp_config.json`)
```json
{
  "mcpServers": {
    "minerva": {
      "command": "node",
      "args": ["C:/caminho/absoluto/minerva/apps/mcp-local/dist/index.js"],
      "env": {
        "MINERVA_URL": "http://localhost:4302",
        "MINERVA_API_KEY": "mnv_sua_chave_gerada"
      }
    }
  }
}
```

#### Claude Code (CLI)
**Modo Local (`stdio`, lê arquivos/pastas do disco):**
```bash
claude mcp add minerva \
  -e MINERVA_URL=http://localhost:4302 \
  -e MINERVA_API_KEY=mnv_sua_chave_gerada \
  -- node "/caminho/absoluto/minerva/apps/mcp-local/dist/index.js"
```

**Modo Remoto (`Streamable HTTP`, zero build local):**
```bash
claude mcp add --transport http minerva https://seu-minerva.com/api/mcp \
  --header "Authorization: Bearer mnv_sua_chave_gerada"
```

#### Gemini CLI (`~/.gemini/settings.json`)
```json
{
  "mcpServers": {
    "minerva": {
      "command": "node",
      "args": ["/caminho/absoluto/minerva/apps/mcp-local/dist/index.js"],
      "env": {
        "MINERVA_URL": "http://localhost:4302",
        "MINERVA_API_KEY": "mnv_sua_chave_gerada"
      }
    }
  }
}
```

#### ChatGPT (Conector MCP Remoto)
1. Exponha seu Minerva via HTTPS (deploy em VPS/Docker ou teste local com `cloudflared tunnel --url http://localhost:4302`).
2. No ChatGPT, adicione um conector MCP apontando para:
   - **URL:** `https://seu-minerva.com/api/mcp`
   - **Autenticação:** `Authorization: Bearer mnv_sua_chave_gerada`

### Passo 4 — Primeiro teste de verificação
Reinicie/recarregue o CLI ou chat e peça à sua IA:
> *"Liste os templates oficiais disponíveis no Minerva usando `minerva_list_templates`."*

Se ela retornar os 4 templates (*Proposta Comercial, Dashboard Executivo, Análise Executiva, RFC Técnica*), a integração está 100% operacional!

---

## 2. Como Compartilhar o MCP com Colegas com Segurança

O Minerva permite compartilhar o acesso MCP com colegas **sem entregar sua senha administrativa (`MINERVA_API_KEY`)**:

### Lado do Admin (Você)
1. Garanta que o Minerva está acessível pela rede (URL HTTPS de produção ou túnel temporário).
2. Abra **`/mcp`** logado como Admin.
3. Em **Chaves de Acesso MCP**, preencha:
   - **Nome da chave:** ex.: `João — Claude Code`
   - **E-mail do usuário / colega:** `joao@empresa.com`
4. Clique em **Gerar Chave**.
5. *(Opcional)* Se quiser que o João versione um artefato ou projeto seu, conceda permissão de **`Editor`** para `joao@empresa.com` naquele Projeto (`/projects`) ou artefato.
6. Copie o snippet já preenchido na aba do cliente que o João usa e envie para ele.

### O que a chave do colega (`mnv_...`) pode e NÃO pode fazer
| Ação | Permitido? |
| :--- | :---: |
| Publicar artefatos próprios (ele vira `owner` dos artefatos que criar, sempre em `Rascunho`) | ✅ |
| Publicar nova versão SemVer (`1.0.1 → 1.0.2`) em artefatos/projetos onde ele é `Editor` | ✅ |
| Ver rascunhos privados do Admin ou artefatos restritos de outros clientes | ❌ (`403`) |
| Excluir artefatos criados pelo Admin | ❌ (`403`) |
| Emitir chaves para outros e-mails | ❌ (`403`) |
| Continuar usando após você clicar em **Revogar** em `/mcp` | ❌ (`401` imediato) |

### Lado do Colega
- **Se usar MCP Remoto (zero instalação):** basta colar o JSON/comando com `https://<seu-dominio>/api/mcp` e `Bearer mnv_...`.
- **Se quiser publicar pastas locais do PC dele (MCP Local):** clona o repositório, roda `npm install && npm run build --workspace=@minerva/shared --workspace=@minerva/mcp-local` e usa o snippet `stdio` apontando `MINERVA_URL` para o seu servidor.

---

## 3. Regras de Governança & Opt-In de Leitura

1. **Rascunho por padrão (`forceDraft: true`):** nenhuma chamada MCP altera diretamente a versão publicada que clientes estão lendo. Você sempre revisa pelo link `versionUrl` retornado (com Quality Gate + Diff) e aprova com 1 clique.
2. **Leitura estritamente opt-in (`allowMcpRead = false` por padrão):**
   - As tools `minerva_read_artifact_content` e `minerva_list_comments` retornam erro `403` até você ativar manualmente **"Permitir leitura via MCP"** no artefato desejado (Dashboard `/` → gerenciar artefato → ativar toggle).
3. **Filtro automático de arquivos sensíveis (`minerva_publish_directory`):** ignora `.env`, `.env.*`, `.git`, `node_modules`, `.next`, `.venv`, `__pycache__`, `.DS_Store` e `Thumbs.db`.

---

## 4. Catálogo Completo de Tools, Resource e Prompt

### Resource & Prompt de Autoria AuronForge
- **Resource `minerva://guidelines/auronforge`**: diretrizes visuais AuronForge, responsividade mobile/tablet, convenção `data-minerva-section` e regras SemVer.
- **Prompt `minerva_authoring_brief`**: gera briefing pronto para `dashboard`, `analise`, `proposta` ou `documentacao`.

### Tools Disponíveis

| Tool | Remoto | Local | Descrição |
| :--- | :---: | :---: | :--- |
| `minerva_publish_artifact` | ✅ | ✅ | Publica conteúdo inline (`content`, `css`, `js` ou `files[]`) como **Rascunho** com SemVer. |
| `minerva_publish_file` | — | ✅ | Lê um arquivo do disco (`.html`, `.md`, `.mmd`, `.csv`, `.json`) e publica como **Rascunho**. |
| `minerva_publish_directory` | — | ✅ | Empacota uma pasta inteira (HTML + CSS + JS + assets) e publica como **Rascunho**. |
| `minerva_list_projects` | ✅ | ✅ | Lista Projetos/Coleções acessíveis ao usuário da chave. |
| `minerva_list_artifacts` | ✅ | ✅ | Lista/filtra artefatos por busca, tipo, acesso, status, projeto ou label. |
| `minerva_get_artifact` | ✅ | ✅ | Retorna metadados, histórico SemVer e seções detectadas. |
| `minerva_read_artifact_content` | ✅ | ✅ | *(Opt-in)* Lê o conteúdo-fonte do artefato se `allowMcpRead = true`. |
| `minerva_list_comments` | ✅ | ✅ | *(Opt-in)* Lê comentários (`open`/`resolved`) por seção se `allowMcpRead = true`. |
| `minerva_get_artifact_analytics` | ✅ | ✅ | Consulta métricas pré-reunião (aberturas, checklist de destinatários, seções mais lidas). |
| `minerva_list_templates` | ✅ | ✅ | Lista os 4 templates oficiais AuronForge. |
| `minerva_get_template_kit` | ✅ | ✅ | Retorna o kit completo de um template: arquivo de exemplo, contexto técnico (`.md`) e prompt de geração. |
| `minerva_create_from_template` | ✅ | ✅ | Instancia um template oficial em **Rascunho v1.0.0**. |
| `minerva_update_artifact` | ✅ | ✅ | Atualiza metadados, projeto, acesso ou labels. |
| `minerva_delete_artifact` | ✅ | ✅ | Exclui permanentemente um artefato (somente `owner`). |

---

## 5. Exemplo Prático — Loop Pós-Reunião com IA

1. No Dashboard do Minerva, abra as configurações do artefato `proposta-acme` e habilite **"Permitir leitura via MCP"**.
2. Peça à sua IA:
   > *"Leia o artefato `proposta-acme` e os comentários abertos (`minerva_list_comments`) no Minerva. Incorpore todos os ajustes solicitados pelo cliente e publique a versão `1.1.0` em Rascunho."*
3. Abra o link retornado, confira o **Diff** (`1.0.0 → 1.1.0`) e o **Quality Gate**, e clique em **Aprovar e Publicar**.

---

## 6. Troubleshooting (Erros Comuns)

| Sintoma / Erro | Causa Provável | Como Resolver |
| :--- | :--- | :--- |
| **`401 Unauthorized`** | Chave incorreta, revogada ou ausente no `env`/`headers`. | Gere uma nova chave em `/mcp` e verifique se `MINERVA_API_KEY` (local) ou `Authorization: Bearer ...` (remoto) foi colado sem espaços extras. |
| **`fetch failed` / `ECONNREFUSED`** | O servidor Minerva não está rodando ou `MINERVA_URL` está errado. | Confirme que `http://localhost:4302/api/health` responde `200 OK` (ou teste a URL HTTPS). |
| **`Cannot find module .../apps/mcp-local/dist/index.js`** | O pacote `mcp-local` ainda não foi compilado ou o caminho no JSON é relativo. | Rode `npm run build --workspace=@minerva/shared --workspace=@minerva/mcp-local` e use o **caminho absoluto** no `args`. |
| **`Leitura via MCP não está habilitada`** | Proteção opt-in (`allowMcpRead = false`) ativa por padrão. | No Dashboard (`/`), clique em gerenciar o artefato e ative **"Permitir leitura via MCP"**. |
| **ChatGPT não conecta em `localhost:4302`** | ChatGPT acessa a partir da nuvem e não enxerga `localhost`. | Faça deploy com HTTPS ou rode `cloudflared tunnel --url http://localhost:4302` para testes rápidos. |
