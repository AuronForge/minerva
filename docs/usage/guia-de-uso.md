# Guia de Uso — Minerva by AuronForge

Este guia cobre todos os fluxos de uso do **Minerva** sob a perspectiva de **Criadores/Curadores (`owner`)**, **Editores (`editor`)** e **Clientes/Leitores (`viewer`)**.

---

## 1. Acesso e Autenticação

O Minerva foi desenhado para **zero atrito**, especialmente para clientes que recebem links no WhatsApp pelo celular ou tablet:

1. **Login por código OTP (6 dígitos, sem senha):**
   - Informe seu e-mail na tela de acesso.
   - Um código de 6 dígitos válido por **10 minutos** (uso único, até 5 tentativas) é enviado por e-mail.
   - Em ambiente local (`MINERVA_DEV_OTP_PREVIEW=true`), o código aparece também no log do servidor e no aviso dev da interface.
2. **Login Social (Google e Microsoft SSO):**
   - Quando configurados no ambiente, os botões **Entrar com Google** e **Entrar com Microsoft** aparecem automaticamente acima do formulário OTP, unificados ao mesmo e-mail na tabela `users`.
3. **API Key Administrativa (Acesso rápido de Owner):**
   - Na tela de acesso, o dono pode clicar em *"Entrar com API Key administrativa"* para iniciar sessão de admin instantaneamente.

---

## 2. Publicando Artefatos (Fluxo Upload-First)

Acesse **`/publish`** (botão **Publicar** na barra superior) ou publique diretamente da sua IA via [MCP](./guia-mcp.md).

### Formatos Suportados
| Formato | Extensões | Experiência no Viewer |
| :--- | :--- | :--- |
| **HTML / CSS / JS** | `.html`, `.htm`, pastas completas ou `.zip` | Executado em sandbox seguro isolado, com assets relativos (CSS, JS, imagens, JSON), links de seção (`data-minerva-section`) e Modo Apresentação. |
| **Markdown Editorial** | `.md`, `.markdown` | GFM completo, destaque de código com botão de cópia, diagramas **Mermaid** integrados, tema claro/escuro e **Deck de Slides** automático ao separar slides com `---`. |
| **Diagramas Mermaid** | `.mmd`, `.mermaid` | Canvas interativo (`MermaidCanvasViewer`) com zoom, reset, alternância de tema e download direto em `.svg`. |
| **Tabelas de Dados** | `.csv`, `.tsv`, `.json` | Explorador interativo (`DataTableViewer`) com busca instantânea, ordenação por coluna, paginação e exportação CSV. |

> **Upload de `.zip`:** pacotes `.zip` são descompactados diretamente no navegador antes do envio, preservando a estrutura de pastas e identificando automaticamente o arquivo principal (`index.html` ou `README.md`).

### Metadados de Publicação
Ao enviar um artefato em `/publish`, você informa apenas os 5 campos essenciais:
1. **Título** *(obrigatório)* — Nome exibido na biblioteca, no viewer e no card Open Graph do WhatsApp.
2. **Descrição** — Resumo executivo exibido no topo e na prévia de compartilhamento.
3. **Projeto *(opcional)*** — Vincula o artefato a uma coleção de cliente (herdando permissões e co-branding).
4. **Controle de Acesso *(opcional)*** — `Não-listado` (padrão, quem tem o link acessa), `Público` (listado na biblioteca) ou `Restrito` (exige e-mail/domínio autorizado).
5. **Labels *(opcional)*** — Etiquetas transversais separadas por vírgula (ex.: `proposta, q4, diretoria`).

---

## 3. Curadoria em 2 Estados, SemVer, Diff e Quality Gate

### Ciclo de Vida (`Rascunho` → `Publicado`)
- Toda publicação via **MCP**, via **Template** ou nova versão enviada por um **Editor** entra automaticamente como **`Rascunho (draft)`**.
- **Segurança para clientes:** enquanto existe um rascunho `1.0.2`, quem tem papel `viewer` continua vendo a versão oficial publicada (`1.0.1`) sem interrupção.
- O **dono do artefato** ou o **criador daquela versão** vê o banner amarelo de curadoria no topo do viewer com o botão **Aprovar e Publicar vX.Y.Z**. Ao aprovar, destinatários autorizados podem receber notificação por e-mail.

### Versionamento SemVer Colaborativo
- Um `editor` (ex.: `joao@parceiro.com`) pode clicar em **Nova versão** no cabeçalho do artefato e subir a `1.0.2` (patch), `1.1.0` (minor) ou `2.0.0` (major) com um *changelog*.
- Todas as versões anteriores permanecem preservadas e acessíveis pelo seletor de versão (`/a/<slug>?v=1.0.1`).

### Quality Gate Automático (0–100)
Cada versão publicada passa por análise automática antes da aprovação:
- **Varredura de segredos vazados** (chaves AWS, tokens `sk-`, `ghp_`, `re_`, chaves privadas PEM, URLs com senha).
- **Responsividade mobile** (presença de `<meta name="viewport">` em HTML).
- **Seções ancoráveis** (`H1`–`H3` em Markdown ou `data-minerva-section`/`id` em HTML).
- **Referências internas quebradas** (links relativos `./styles.css`, `./app.js` ausentes no pacote).
- **Peso do pacote** (alerta para bundles pesados em 4G/mobile).

### Comparação Visual (Diff SemVer)
Quando um artefato possui 2 ou mais versões, donos e editores podem clicar em **Comparar Diff** para inspecionar arquivos adicionados/removidos/alterados, seções novas e diff linha-a-linha colorido.

---

## 4. Recursos para Conduzir Reuniões

### Links Diretos para Seções (`#secao`)
- Clique em **Seções** no cabeçalho do viewer (ou use o sumário lateral em Markdown).
- Clique em **`#link`** ao lado de qualquer seção para copiar `/a/<slug>#id-da-secao` e enviar no WhatsApp — ao abrir, o artefato rola automaticamente até o ponto exato (inclusive dentro de dashboards HTML em sandbox).

### Modo Apresentação & Deck de Slides
- Clique em **Apresentar** / **Slides** ou pressione a tecla **`F`**.
- A barra superior é ocultada e um controle flutuante aparece na base da tela.
- Use **`←` / `→`** (ou `PageUp` / `PageDown`) para navegar entre seções ou slides (`---` em Markdown), e **`Esc`** para sair.

### Comentários e Anotações por Seção
- Clique em **Comentários** (ou no ícone de comentário ao lado de uma seção no drawer de Seções).
- Cada comentário fica ancorado à **versão SemVer** e à **seção** selecionada.
- Filtre por **Abertos** ou **Resolvidos** antes da reunião; donos e editores podem marcar itens como **Resolvido** conforme a discussão avança.
- Se a flag **`Permitir leitura via MCP`** estiver ativa no artefato, sua IA consegue ler os comentários abertos (`minerva_list_comments`) e gerar a próxima versão já endereçando todos os pontos!

### Exportação para PDF Executivo
- Clique em **PDF** (ícone de impressora) no cabeçalho do viewer.
- Menus, barras e botões são automaticamente ocultados (`@media print`) e um cabeçalho executivo limpo (Minerva × Cliente, título, versão e data) é inserido para impressão ou "Salvar como PDF".

---

## 5. Projetos, Co-branding e Permissões Herdadas

Em **`/projects`**:
1. Crie um **Projeto / Coleção** informando nome, **Cliente / Parceiro**, **Logo do Cliente (URL)**, **Cor de destaque (hex)** e opcionalmente um **Subdomínio / Domínio customizado**.
2. Clique no ícone de **Escudo (Permissões)** para adicionar e-mails (`ana@cliente.com`) ou domínios inteiros (`@cliente.com`) como `Visualizador` ou `Editor`.
3. Todos os artefatos vinculados ao projeto **herdam automaticamente** essas permissões e exibem a faixa de co-branding + logo do cliente no portal `/p/<slug>`, no viewer e no PDF.

---

## 6. Analytics Pré-Reunião

Donos e editores visualizam o botão **Analytics** na barra do viewer de qualquer artefato:
- **KPIs:** total de aberturas, leitores únicos, leitores identificados, apresentações iniciadas, exportações PDF e tempo médio por seção.
- **Checklist Pré-Reunião:** lista todos os destinatários autorizados (diretos e herdados do projeto) indicando claramente quem **já leu** (`Leu Nx` + horário) e quem **ainda não abriu**.
- **Engajamento por Seção:** ranking clicável das seções mais visitadas e tempo médio de atenção.
- **Tendência & Dispositivos:** gráfico dos últimos 14 dias e divisão Desktop / Tablet / Mobile.

---

## 7. Galeria de Templates AuronForge

Em **`/templates`**, escolha entre 4 modelos oficiais já prontos para seções, apresentações e Quality Gate:
1. **Proposta Comercial Executiva** *(Markdown + Deck de Slides)*
2. **Dashboard Executivo Interativo** *(HTML/CSS/JS responsivo com filtros e gráfico SVG sem CDN)*
3. **Análise Executiva & Diagnóstico** *(Markdown + Mermaid + matriz de prioridades)*
4. **RFC Técnica & Arquitetura (ADR)** *(Markdown + diagrama de sequência Mermaid + trade-offs)*

Clique em **Usar Template**, preencha os metadados e o nome do cliente para gerar imediatamente um **Rascunho v1.0.0** pronto para revisão.
