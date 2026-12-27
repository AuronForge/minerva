# Product Discovery — Minerva by AuronForge

> **Contexto estratégico:** O **Minerva** é o primeiro módulo fundacional do **Hub de Ferramentas de IA da AuronForge**. Além de resolver de ponta a ponta a publicação e o compartilhamento de artefatos gerados por IA, ele inaugura os padrões de identidade, controle de acesso, curadoria, identidade visual (*Prisma Editorial Tech*) e integração MCP reutilizáveis pelos demais módulos do ecossistema.

---

## 1. Problema & Tese do Produto

### O Problema Original
Ao criar **dashboards interativos, análises, propostas comerciais e documentações** com IA (HTML/CSS/JS, Markdown, diagramas ou tabelas), a última milha até o leitor quebrava:
- Enviar `.html` ou `.md` solto no **WhatsApp** gera leitura precária (principalmente no celular/tablet), perde formatação/interatividade e transmite baixo acabamento executivo.
- Subir no **GitHub** gera fricção operacional, intimida clientes e parceiros de negócio e expõe estrutura técnica desnecessária.
- Sem versionamento e curadoria, reuniões perdem tempo localizando a versão correta (`proposta_final_v2_corrigida.html`) ou o trecho específico em discussão.

### A Tese do Minerva
Transformar qualquer artefato gerado por IA em uma **entrega viva, responsiva, governada e pronta para reunião**, publicada em segundos via **MCP** (Claude, Gemini, Antigravity, ChatGPT) ou upload Web — acessível confortavelmente no **desktop, tablet ou celular** para acelerar decisões com clientes, parceiros, desenvolvedores e amigos.

---

## 2. Personas & Jobs-to-be-Done (JTBD)

| Persona | Perfil | Principal Objetivo (JTBD) | Dores Resolvidas |
| :--- | :--- | :--- | :--- |
| **Criador / Curador (`owner`)** | Gera entregas com IA, valida qualidade e compartilha com terceiros | Publicar direto da IA ou por upload, revisar qualidade antes do cliente ver, controlar acessos e iterar versões com histórico limpo | Arquivos soltos, risco de enviar versão errada, vazamento de propostas ou segredos |
| **Cliente / Parceiro (`viewer`)** | Executivo/negócio que frequentemente abre links no **WhatsApp pelo celular/tablet** | Ler proposta, análise ou dashboard sem criar senha, ir direto à seção em pauta na call, comentar dúvidas e exportar PDF | HTML quebrado no mobile, Markdown cru, barreira de cadastro |
| **Colaborador / Editor (`editor`)** | Desenvolvedor ou colega convidado para evoluir uma entrega | Abrir a versão oficial (`1.0.1`), produzir a próxima versão SemVer (`1.0.2`) e submetê-la à curadoria sem sobrescrever o histórico | Perda de histórico em ZIPs e falta de separação entre leitor e editor |
| **Leitor Público / Amigo** | Recebe demos, estudos ou ferramentas abertas | Abrir instantaneamente sem fricção de login em qualquer tela | Telas de cadastro desnecessárias |
| **Agente de IA (via MCP)** | Claude Code, Gemini CLI, Antigravity, ChatGPT | Gerar artefatos aderentes ao padrão AuronForge, publicar em `Rascunho` e (quando autorizado) ler comentários/conteúdo para propor a próxima versão | Falta de contrato padronizado de publicação, seções e diretrizes visuais |

---

## 3. Jornadas Principais

### Jornada A — Da IA até a Reunião de Decisão

```mermaid
flowchart LR
  A["IA lê Guidelines AuronForge via MCP"] --> B["Gera HTML/JS ou MD responsivo com seções"]
  B --> C["Publica via MCP como Rascunho (1.0.0) + Quality Gate"]
  C --> D["Curador revisa, vê Diff/Score e aprova -> Publicado"]
  D --> E["Envia link no WhatsApp (Open Graph) ou Portal do Projeto"]
  E --> F["Cliente lê no celular/desktop e navega por #secao"]
  F --> G["Owner confere Analytics pré-reunião + conduz em Modo Apresentação"]
```

### Jornada B — Iteração Colaborativa & Loop Pós-Reunião

```mermaid
sequenceDiagram
  actor Owner as Curador (Owner)
  actor Editor as Editor (ex.: João)
  actor Cliente as Cliente (Viewer)
  participant Minerva as Minerva
  participant MCP as IA via MCP

  Owner->>Minerva: Concede acesso por e-mail/domínio (ou herda do Projeto)
  Cliente->>Minerva: Acessa v1.0.1 via OTP/OAuth e comenta na seção #investimento
  Editor->>Minerva: Sobe v1.0.2 em Rascunho (v1.0.1 segue ativa para o Cliente)
  opt Opt-in allowMcpRead = true
    Owner->>MCP: "Leia o artefato e os comentários abertos"
    MCP->>Minerva: minerva_read_artifact_content + minerva_list_comments
    MCP->>Minerva: Publica v1.1.0 em Rascunho
  end
  Owner->>Minerva: Compara Diff (1.0.1 vs 1.1.0) e Aprova -> Publicado
  Minerva-->>Cliente: Notificação por e-mail com link da v1.1.0
```

---

## 4. Decisões de Produto Validadas no Discovery

1. **Priorização da Experiência de Leitura & Reunião:**
   1. Links diretos para seções (`#secao` em Markdown e HTML);
   2. Modo Apresentação (e Deck de Slides `---`);
   3. Comentários e anotações ancorados por seção/versão (`Aberto`/`Resolvido`);
   4. Exportação limpa para PDF executivo.
2. **Fluxo Upload-First na Web:** publicação focada no envio de arquivos, pastas ou `.zip` com 5 metadados objetivos (*Título, Descrição, Projeto opcional, Controle de Acesso opcional e Labels opcionais*).
3. **Curadoria Enxuta em 2 Estados:** apenas **`Rascunho`** e **`Publicado`** (sem estados intermediários como "Em Revisão" ou "Arquivado", e sem expiração automática de link).
4. **Identidade Progressiva:** OTP 6 dígitos sem senha desde o Dia 1 → OAuth Google/Microsoft → SSO unificado do Hub AuronForge.
5. **Segurança MCP por Menor Privilégio:** toda publicação via MCP entra em `Rascunho`; toda leitura de conteúdo ou comentários via MCP é bloqueada por padrão e só funciona com opt-in explícito (`allowMcpRead = true`).

---

## 5. Matriz de Papéis & Permissões

| Ação | `viewer` | `editor` | `owner` |
| :--- | :---: | :---: | :---: |
| Abrir versão **Publicada**, `#secoes`, Apresentação e exportar PDF | ✅ | ✅ | ✅ |
| Comentar em seções da versão ativa | ✅ | ✅ | ✅ |
| Visualizar versões em **Rascunho**, Diff SemVer, Quality Gate e Analytics | ❌ | ✅ | ✅ |
| Gerar nova versão SemVer (`1.0.1 → 1.0.2`) em **Rascunho** | ❌ | ✅ | ✅ |
| Promover **Rascunho → Publicado** | ❌ | ✅ *(versões criadas por ele)* | ✅ *(qualquer versão)* |
| Resolver/excluir comentários | ❌ *(só próprios)* | ✅ | ✅ |
| Gerenciar permissões, opt-in MCP, Co-branding e exclusão | ❌ | ❌ | ✅ |

---

## 6. Roadmap Consolidado (100% Entregue — 31/31 Histórias)

| Onda | Épicos | Histórias | Status |
| :--- | :--- | :---: | :---: |
| **MVP — Fundação AuronForge** | E1 (OTP/Acesso), E2 (SemVer/Curadoria), E3 (Sandbox/Seções/Apresentação/OG), E4 (Projetos/Labels/Upload), E5 (MCP Híbrido) | `US-01`–`US-18` (18/18) | ✅ Concluído |
| **Onda V1 — Colaboração, Identidade & Curadoria Inteligente** | E6 (Comentários/PDF/MCP Comentários/Co-branding), E7 (OAuth Google-Microsoft/Notificações), E9 (Diff/Quality Gate/ZIP + `.mmd`/`.csv`/Slides) | `US-19`–`US-24`, `US-29`–`US-31` (9/9) | ✅ Concluído |
| **Onda V2 — Ecossistema Hub AuronForge & Escala** | E8 (Hub SSO, Analytics por Seção, Galeria de Templates, Subdomínios & S3/R2) | `US-25`–`US-28` (4/4) | ✅ Concluído |
