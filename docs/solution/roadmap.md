# Roadmap do Produto — Minerva by AuronForge

> **Posição atual (`v2.0.0`):** 100% da fundação planejada no Discovery (**MVP + V1 + V2 — 31/31 histórias**) está entregue, validada E2E e documentada. Este Roadmap organiza os **próximos horizontes de evolução** do Minerva como produto independente e como módulo fundacional do **Hub de Ferramentas de IA da AuronForge**.
>
> **Planilha de acompanhamento (CSV para Excel/Sheets ou DataTableViewer do Minerva):** [`roadmap-tracker.csv`](./roadmap-tracker.csv).

---

## 1. Visão de Evolução por Horizontes

```mermaid
flowchart LR
  H0["v1.0–v2.0 · Entregue ✅<br/>Fundação, Curadoria, MCP Híbrido,<br/>Comentários, PDF, OAuth, Hub SSO,<br/>Analytics, Templates, S3/R2"]
  H1["v2.1 · Curto Prazo (Agora)<br/>Prontidão de Produção,<br/>WhatsApp OG PNG, Hardening<br/>& UX de Gestão"]
  H2["v3.0 · Médio Prazo (Próximo)<br/>Aceite Formal de Propostas,<br/>Grafo de Arquivos & Projetos,<br/>Threads/Menções, Webhooks & AI Review"]
  H3["v4.0 · Longo Prazo (Futuro)<br/>Multi-Tenant, Hub AuronForge Shell,<br/>Artefatos Conectados a Dados Vivos<br/>& Compliance Enterprise"]

  H0 --> H1 --> H2 --> H3
```

---

## 2. Linha de Base Entregue (`v1.0` → `v2.0.0` · Concluído ✅)

| Release | Foco Estratégico | Principais Entregas |
| :--- | :--- | :--- |
| **`v1.0` · MVP** | Publicação governada e reunião rápida | OTP 6 dígitos, acesso `public`/`unlisted`/`restricted` (`owner`/`editor`/`viewer`), Curadoria `Rascunho → Publicado`, SemVer, Sandbox HTML em origem opaca, Links diretos para seções (`#secao`), Modo Apresentação, Projetos com herança de permissões, Labels e MCP Híbrido (Remoto HTTP + Local `stdio`, opt-in `allowMcpRead`, Guidelines AuronForge). |
| **`v1.5` · Onda V1** | Colaboração, identidade & curadoria inteligente | Identidade visual **Prisma Editorial Tech**, Upload-First (`.zip`, pastas, `.mmd`, `.csv`/`.json`, Slides `---`), Diff Visual SemVer, Quality Gate automático (0–100), Comentários ancorados por seção/versão, Exportação PDF executiva, leitura de comentários via MCP (opt-in), Co-branding por Projeto, Login Social Google/Microsoft e Notificações por e-mail. |
| **`v2.0` · Onda V2** | Ecossistema Hub AuronForge & Escala | SSO unificado do Hub AuronForge (cookie cross-subdomain + handoff HMAC + `/api/hub/manifest`), Analytics de leitura e engajamento por seção (com checklist pré-reunião), Galeria de 4 Templates oficiais (Web + API + MCP), Subdomínios customizados e Object Storage S3/R2 (AWS SigV4 nativo). |

---

## 3. Horizonte 1 — Prontidão de Produção & Acabamento WhatsApp (`v2.1` · Curto Prazo)

*Objetivo: eliminar qualquer atrito operacional para colocar o Minerva em produção real com clientes e parceiros externos.*

| Iniciativa | Valor de Negócio | Prioridade | Esforço |
| :--- | :--- | :---: | :---: |
| **Card Open Graph em PNG nativo (`/api/og`)** | WhatsApp (iOS/Android) e LinkedIn exibem miniaturas perfeitas apenas para raster (`PNG`/`JPG`); renderizar o card AuronForge em PNG via Satori/resvg eleva drasticamente a apresentação no compartilhamento. | **P0** | P |
| **Hardening de Produção & Observabilidade** | Rate limiting por IP/e-mail no OTP (`/api/auth/otp/*`), logs estruturados JSON, métricas `/api/health` expandidas e rotina documentada de backup SQLite/PostgreSQL. | **P0** | M |
| **Gestão de Metadados & Permissões no Viewer** | Permitir ao `owner` editar título, descrição, labels, `accessMode`, opt-in `allowMcpRead` e convites de e-mail diretamente em um drawer dentro de `/artifacts/[slug]`, sem precisar voltar ao Dashboard. | **P1** | P |
| **PDF Server-Side Fiel (Opcional via Headless Chromium)** | Garantir PDF idêntico ao visual de tela inclusive em dashboards HTML complexos com gráficos interativos e fundos escuros, mantendo `window.print()` como fallback leve. | **P1** | M |
| **Onboarding & Configuração Guiada de MCP** | Botão "Copiar comando pronto" + teste de conexão em tempo real em `/mcp` e geração de múltiplas API Keys nomeadas (ex.: *"Notebook Trabalho"*, *"ChatGPT"*), com revogação individual. | **P1** | M |

---

## 4. Horizonte 2 — Colaboração Rica, Decisão Formal & Automação (`v3.0` · Médio Prazo)

*Objetivo: transformar o Minerva no ponto oficial de fechamento de propostas e evolução contínua entre pessoas e agentes de IA.*

| Iniciativa | Valor de Negócio | Prioridade | Esforço |
| :--- | :--- | :---: | :---: |
| **Aceite Formal de Propostas (Sign-off Executivo)** | Permitir que um cliente autenticado clique em **"Aprovar Proposta v1.2.0"**, registrando prova auditável (e-mail autenticado, timestamp, versão SemVer, hash SHA-256 do bundle e observação opcional). | **P0** | M |
| **Grafo de Relações entre Arquivos e Projetos (Knowledge Graph)** | Construir e navegar visualmente um grafo interativo conectando Projetos, Artefatos, Labels, Versões SemVer e referências cruzadas entre documentos (`/artifacts/<slug>`, `#secao` e assets relacionados) — disponível na UI (`/graph`) e via MCP (`minerva_get_knowledge_graph`) respeitando as permissões de acesso. | **P1** | M |
| **Threads, Menções (`@email`) & Reações em Comentários** | Responder comentários em thread, mencionar colegas/clientes com notificação automática por e-mail e vincular comentários resolvidos à versão SemVer que os endereçou. | **P1** | M |
| **Webhooks & Integrações de Saída** | Disparar eventos HTTP assinados (`artifact.published`, `comment.created`, `proposal.approved`, `analytics.first_read`) para Slack, Microsoft Teams, n8n, Zapier ou WhatsApp Business. | **P1** | M |
| **Templates Customizados pelo Usuário** | Permitir salvar qualquer artefato aprovado como template interno da equipe/cliente (além dos 4 oficiais AuronForge), reutilizável na UI e via MCP. | **P1** | M |
| **AI Curadoria Assistida (Quality Gate Semântico)** | Complementar o Quality Gate determinístico com revisão opcional por LLM: checagem de clareza executiva, inconsistência de números em tabelas, links externos quebrados e aderência ao tom AuronForge. | **P2** | G |
| **Comparação Visual Side-by-Side (Rendered Diff)** | Além do Diff de código/texto, visualizar `v1.0.1` vs `v1.0.2` lado a lado renderizados para revisão executiva rápida antes da aprovação. | **P2** | M |

---

## 5. Horizonte 3 — Plataforma Multi-Tenant & Hub AuronForge (`v4.0` · Longo Prazo)

*Objetivo: consolidar o Minerva como pilar nativo do ecossistema multi-ferramentas AuronForge em escala corporativa.*

| Iniciativa | Valor de Negócio | Prioridade | Esforço |
| :--- | :--- | :---: | :---: |
| **Workspaces / Multi-Tenancy & RBAC Corporativo** | Separação por organização/equipe (`workspace_id`), papéis de organização (`Org Admin`, `Curador`, `Editor`, `Convidado`), quotas de armazenamento e faturamento por workspace. | **P1** | G |
| **Shell Unificado do Hub AuronForge** | Barra de ecossistema compartilhada entre Minerva e futuros módulos do Hub (ex.: Discovery Studio, Prompt Forge, Base de Conhecimento) com busca global federada, identidade única e histórico cruzado. | **P1** | G |
| **Artefatos Conectados a Dados Vivos & TSX/React Sandbox** | Compilação segura de artefatos `.jsx`/`.tsx` gerados por IA (muito comuns em Claude Artifacts / ChatGPT) e conectores read-only seguros para atualizar KPIs de dashboards sob demanda. | **P1** | G |
| **Governança & Compliance Enterprise** | Audit Log imutável de acessos e alterações, SAML 2.0 / OIDC corporativo, marca d'água dinâmica com e-mail do leitor em PDFs confidenciais e política de retenção de dados (LGPD). | **P2** | G |

---

## 6. Matriz de Priorização (Próximas Decisões)

| Quadrante | Recomendações Imediatas |
| :--- | :--- |
| **Alto Impacto · Baixo Esforço *(Quick Wins)*** | 1. **OG Image PNG** para WhatsApp (`v2.1`)<br/>2. **Drawer de Edição/Permissões no Viewer** (`v2.1`)<br/>3. **Múltiplas API Keys nomeadas** (`v2.1`) |
| **Alto Impacto · Médio Esforço *(Apostas Principais)*** | 1. **Hardening de Produção (Rate Limit + Backup + Logs)** (`v2.1`)<br/>2. **Aceite Formal de Propostas (Sign-off com SHA-256)** (`v3.0`)<br/>3. **Grafo de Relações entre Arquivos e Projetos (`/graph` + MCP)** (`v3.0`)<br/>4. **Webhooks (`first_read`, `comment.created`, `approved`)** (`v3.0`) |
| **Estratégico · Longo Prazo *(Plataforma)*** | 1. **Suporte a React/TSX em Sandbox** (`v4.0`)<br/>2. **Workspaces Multi-Tenant & Shell do Hub AuronForge** (`v4.0`) |

---

## 7. Indicadores de Sucesso (KPIs de Produto)

- **Velocidade da IA até a reunião:** tempo médio entre geração via MCP e aprovação (`draft → published`) **< 3 minutos**.
- **Preparação pré-reunião:** percentual de destinatários autorizados que abrem o artefato antes da call (medido nativamente no Analytics do Minerva).
- **Engajamento assíncrono:** taxa de comentários resolvidos entre versões SemVer consecutivas (`v1.0.0 → v1.1.0`).
- **Qualidade de entrega:** média de score do Quality Gate **≥ 90/100** nas versões publicadas.
- **Adoção mobile/WhatsApp:** percentual de aberturas em dispositivos mobile/tablet com leitura de ≥ 2 seções.
