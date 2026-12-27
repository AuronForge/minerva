# ADR-004: Arquitetura MCP Híbrida (Streamable HTTP + Local `stdio`) e Leitura Estritamente Opt-In

- **Status:** Aceito
- **Fase:** MVP (estendido em V1 e V2)
- **Componentes afetados:** `apps/web/src/lib/mcp-server.ts`, `apps/web/src/app/api/mcp/route.ts`, `apps/mcp-local/src/index.ts`, `apps/mcp-local/src/client.ts`, `packages/shared/src/guidelines.ts`

## Contexto

O Minerva precisa integrar-se desde o início com **4 ecossistemas de IA distintos**: Claude Code, Gemini CLI, Antigravity e ChatGPT.
- CLIs locais trabalham com arquivos e diretórios inteiros no disco do usuário (`stdio`).
- ChatGPT e clientes web exigem um endpoint HTTP remoto (`Streamable HTTP`).

Além disso, propostas comerciais e análises estratégicas contêm informações confidenciais: permitir que qualquer sessão de IA leia livremente todos os artefatos ou comentários do servidor violaria o princípio do menor privilégio.

## Alternativas Consideradas

1. **Apenas MCP Remoto (HTTP):** impediria publicar pastas locais multi-arquivo (HTML + CSS + JS + imagens) direto do disco nos CLIs sem colar conteúdo gigante no prompt.
2. **Apenas MCP Local (`stdio`):** deixaria ChatGPT e clientes remotos de fora.
3. **MCP Híbrido compartilhando o mesmo contrato `@minerva/shared` + opt-in explícito por artefato:** escolhida.

## Decisão

1. **MCP Remoto (`POST /api/mcp`)** utilizando `WebStandardStreamableHTTPServerTransport` do `@modelcontextprotocol/sdk`, autenticado por `MINERVA_API_KEY`.
2. **MCP Local (`apps/mcp-local`)** utilizando `StdioServerTransport`, adicionando `minerva_publish_file` e `minerva_publish_directory` (com exclusão automática de `node_modules`, `.git`, `.env*`) sobre a API REST do Minerva.
3. **Publicação sempre em Rascunho (`forceDraft: true`):** nenhum agente de IA altera diretamente a versão publicada vista pelo cliente.
4. **Leitura estritamente opt-in (`allowMcpRead = false` por padrão):** `minerva_read_artifact_content` e `minerva_list_comments` validam explicitamente `artifact.allowMcpRead === true` antes de retornar conteúdo ou comentários.
5. **Guidelines via MCP Resource & Prompt:** `minerva://guidelines/auronforge` e `minerva_authoring_brief` garantem que os artefatos gerados já nasçam responsivos e com marcação `data-minerva-section`.

## Consequências

- **Positivas:** compatibilidade imediata com Claude, Gemini, Antigravity e ChatGPT; publicação de projetos locais inteiros sem estouro de contexto; governança forte para documentos confidenciais.
- **Negativas / Trade-offs:** novas tools MCP exigem registro sincronizado em dois lugares (`apps/web/src/lib/mcp-server.ts` e `apps/mcp-local/src/index.ts`), mitigado pelo reuso total de tipos/schemas em `@minerva/shared`.
