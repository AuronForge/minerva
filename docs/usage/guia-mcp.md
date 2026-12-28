# Guia de Integração MCP & CLIs — Minerva by AuronForge

O **Minerva** oferece uma arquitetura **MCP (Model Context Protocol) Híbrida** desde o início, permitindo publicar artefatos diretamente dos seus agentes e CLIs de IA (**Claude Code, Gemini CLI, Antigravity e ChatGPT**).

> Você também pode consultar snippets prontos com a sua URL atual diretamente na página **`/mcp`** do Minerva.

---

## 1. Qual Transporte MCP Escolher?

| Transporte | Onde roda | Ideal para | Diferencial |
| :--- | :--- | :--- | :--- |
| **MCP Local (`stdio`)** | `apps/mcp-local/dist/index.js` | **Claude Code, Gemini CLI, Antigravity, Cursor** | Lê arquivos locais (`.html`, `.md`, `.mmd`, `.csv`, `.json`) e **diretórios inteiros do disco** (ignorando `node_modules`, `.git`, `.env`) e envia à API do Minerva. |
| **MCP Remoto (`Streamable HTTP`)** | `POST /api/mcp` no servidor Minerva | **ChatGPT, conectores cloud e clientes remotos** | Zero instalação local; basta apontar a URL + header `Authorization: Bearer <MINERVA_API_KEY>`. |

---

## 2. Configuração por Cliente

### Pré-requisito para o MCP Local (`stdio`)
Compile os pacotes uma vez no repositório:
```bash
npm install
npm run build --workspace=@minerva/shared
npm run build --workspace=@minerva/mcp-local
```

### Antigravity / Claude Desktop / Cursor (`mcp_config.json`)
```json
{
  "mcpServers": {
    "minerva": {
      "command": "node",
      "args": ["/caminho/absoluto/minerva/apps/mcp-local/dist/index.js"],
      "env": {
        "MINERVA_URL": "http://localhost:3000",
        "MINERVA_API_KEY": "minerva-dev-key-local"
      }
    }
  }
}
```

### Claude Code (CLI)
```bash
claude mcp add minerva \
  -e MINERVA_URL=http://localhost:3000 \
  -e MINERVA_API_KEY=minerva-dev-key-local \
  -- node /caminho/absoluto/minerva/apps/mcp-local/dist/index.js
```

### Gemini CLI (`~/.gemini/settings.json`)
```json
{
  "mcpServers": {
    "minerva": {
      "command": "node",
      "args": ["/caminho/absoluto/minerva/apps/mcp-local/dist/index.js"],
      "env": {
        "MINERVA_URL": "http://localhost:3000",
        "MINERVA_API_KEY": "minerva-dev-key-local"
      }
    }
  }
}
```

### ChatGPT / Clientes HTTP Remotos (Streamable HTTP)
- **URL do Servidor MCP:** `https://seu-minerva.auronforge.com/api/mcp` *(ou `http://localhost:3000/api/mcp`)*
- **Autenticação:** `Authorization: Bearer <MINERVA_API_KEY>` *(ou header `X-API-Key: <MINERVA_API_KEY>`)*

---

## 3. Chaves Individuais para Colegas (`mnv_...`) & Regras de Segurança

1. **Chaves individuais por usuário (`mnv_...`):**
   - Na página **`/mcp`** (logado), você pode emitir chaves nomeadas (ex.: *"João — Claude Code"*, *"Meu Notebook"*) vinculadas ao seu e-mail ou — como Admin — ao e-mail de um colega.
   - A chave é armazenada apenas como hash **SHA-256**, exibida uma única vez, herda **estritamente** as permissões do e-mail vinculado (sem privilégios de admin) e pode ser revogada com efeito imediato.
   - Ao gerar uma chave em `/mcp`, todos os snippets abaixo (Claude Code, Gemini CLI, Antigravity e ChatGPT) são preenchidos automaticamente para você enviar prontos ao colega.
2. **Rascunho por padrão (`forceDraft: true`):**
   - Toda publicação originada pelo MCP entra **obrigatoriamente em `Rascunho`**, mesmo quando atualiza um artefato já publicado. Isso impede que uma geração imprevista sobrescreva o link que o cliente está visualizando.
   - O retorno da tool traz o link direto de revisão (`versionUrl`), as seções detectadas e o score do **Quality Gate**.
2. **Leitura Estritamente Opt-In (`allowMcpRead`):**
   - Por padrão, todo artefato nasce com `allowMcpRead = false`.
   - As tools **`minerva_read_artifact_content`** e **`minerva_list_comments`** retornam erro de permissão enquanto o Owner não ativar explicitamente *"Permitir leitura via MCP"* nas configurações daquele artefato.
3. **Filtro automático de arquivos sensíveis (MCP Local):**
   - `minerva_publish_directory` ignora automaticamente `.env`, `.env.*`, `.git`, `node_modules`, `.next`, `.venv`, `__pycache__`, `.DS_Store` e `Thumbs.db`.

---

## 4. Catálogo de Tools, Resources & Prompts

### Resource & Prompt de Autoria AuronForge
- **Resource `minerva://guidelines/auronforge`**: entrega à IA as diretrizes visuais AuronForge (Prisma Editorial Tech), regras de responsividade mobile/tablet, convenção `data-minerva-section` para links diretos de seção e regras de SemVer.
- **Prompt `minerva_authoring_brief`**: gera um briefing estruturado para `dashboard`, `analise`, `proposta` ou `documentacao`.

### Ferramentas (Tools)

| Tool | Remoto | Local | Descrição |
| :--- | :---: | :---: | :--- |
| `minerva_publish_artifact` | ✅ | ✅ | Publica conteúdo inline (`content`, `css`, `js` ou `files[]`) como **Rascunho** com SemVer automático ou explícito. |
| `minerva_publish_file` | — | ✅ | Lê um arquivo do disco (`.html`, `.md`, `.mmd`, `.csv`, `.json`) e publica como **Rascunho**. |
| `minerva_publish_directory` | — | ✅ | Empacota uma pasta inteira (HTML + CSS + JS + assets) e publica como **Rascunho** multi-arquivo. |
| `minerva_list_projects` | ✅ | ✅ | Lista Projetos/Coleções disponíveis para vincular entregas via `projectSlug`. |
| `minerva_list_artifacts` | ✅ | ✅ | Lista e filtra artefatos por busca, tipo, acesso, status, projeto ou label. |
| `minerva_get_artifact` | ✅ | ✅ | Retorna metadados completos, histórico SemVer, seções detectadas e permissões. |
| `minerva_read_artifact_content` | ✅ | ✅ | *(Opt-in)* Lê o código-fonte/texto de um artefato se `allowMcpRead = true`. |
| `minerva_list_comments` | ✅ | ✅ | *(Opt-in)* Lê comentários e anotações de reunião (`open`/`resolved`) por seção se `allowMcpRead = true`. |
| `minerva_get_artifact_analytics` | ✅ | ✅ | Consulta métricas pré-reunião (aberturas, leitores identificados, checklist de destinatários e seções mais vistas). |
| `minerva_list_templates` | ✅ | ✅ | Lista os 4 templates oficiais AuronForge. |
| `minerva_create_from_template` | ✅ | ✅ | Instancia um template oficial em **Rascunho v1.0.0**. |
| `minerva_update_artifact` | ✅ | ✅ | Atualiza título, descrição, projeto, nível de acesso ou labels. |
| `minerva_delete_artifact` | ✅ | ✅ | Exclui permanentemente um artefato e todas as suas versões armazenadas. |

---

## 5. Exemplo de Fluxo Pós-Reunião com a IA

1. Ative **"Permitir leitura via MCP"** no artefato da proposta (ex.: `proposta-acme`).
2. No seu CLI (Claude, Gemini ou Antigravity), peça:
   > *"Leia o artefato `proposta-acme` e os comentários abertos no Minerva. Atualize o documento incorporando os pedidos do cliente e publique a versão `1.1.0` em rascunho."*
3. A IA chama `minerva_read_artifact_content` + `minerva_list_comments`, aplica os ajustes e chama `minerva_publish_artifact` (ou `minerva_publish_file`) com `slug: "proposta-acme"`, `bump: "minor"`.
4. Você abre o link de revisão retornado, confere o **Diff Visual** (`1.0.0 → 1.1.0`) e o **Quality Gate**, e clica em **Aprovar e Publicar**.
