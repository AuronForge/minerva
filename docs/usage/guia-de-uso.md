# Guia de Uso Passo a Passo — Minerva by AuronForge

Este guia explica **como usar o Minerva na prática**, desde o primeiro acesso até a condução de uma reunião com clientes, colaboração com editores e leitura de métricas.

---

## 1. Como funciona o acesso (Papéis e Login)

### Quem pode fazer o quê?
- **Dono (`owner`):** quem criou o artefato/projeto (ou o e-mail definido em `MINERVA_ADMIN_EMAIL`). Controla permissões, aprova versões, vê Analytics, ativa leitura via MCP e pode excluir.
- **Editor (`editor`):** convidado por e-mail ou `@domínio` com permissão de edição. Pode ver rascunhos, ver Diff/Analytics, subir novas versões SemVer (`1.0.1 → 1.0.2`) e aprovar as versões que ele mesmo criou.
- **Visualizador (`viewer`):** cliente, parceiro ou amigo. Vê **somente a versão oficial `Publicado`**, pode navegar por `#secoes`, usar Modo Apresentação, comentar e exportar PDF.

### Como entrar na plataforma
1. **Via Código OTP de 6 dígitos (padrão para clientes e celular/WhatsApp):**
   - Informe seu e-mail na tela de acesso e clique em **Enviar código**.
   - Digite o código de 6 dígitos recebido (válido por 10 min, uso único).
   - *Em ambiente local (`MINERVA_DEV_OTP_PREVIEW=true`):* o código aparece diretamente em um aviso na tela e no terminal do servidor — não precisa configurar e-mail para testar.
2. **Via Google ou Microsoft SSO:**
   - Quando configurados pelo administrador no `.env`, os botões **Entrar com Google** e **Entrar com Microsoft** aparecem automaticamente acima do campo de e-mail.
3. **Via API Key (para Admin ou colega com chave `mnv_...`):**
   - Clique em **"Entrar com API Key administrativa"** na tela de acesso e informe a chave.

---

## 2. Publicando seu primeiro artefato (Passo a Passo)

Existem **3 formas** de criar um artefato no Minerva:

### Forma A — Enviando arquivos pela Web (`/publish`)
1. Clique em **+ Publicar** no canto superior direito.
2. **Arraste e solte** (ou clique para selecionar):
   - Um arquivo único (`.html`, `.md`, `.mmd`, `.csv`, `.tsv` ou `.json`); **ou**
   - Uma **pasta inteira** (ex.: `index.html` + `styles.css` + `app.js` + imagens); **ou**
   - Um pacote **`.zip`** (descompactado automaticamente no navegador).
3. Preencha os **5 campos de metadados**:
   - **Título** *(obrigatório)* — nome exibido no cabeçalho e na prévia do WhatsApp.
   - **Descrição** — resumo curto do material.
   - **Projeto *(opcional)*** — agrupa o artefato em um portal de cliente (herdando permissões e co-branding).
   - **Controle de Acesso *(opcional)***:
     - `Não-listado` *(padrão)*: qualquer pessoa com o link abre sem login; não aparece na vitrine pública.
     - `Público`: listado na biblioteca inicial para qualquer visitante.
     - `Restrito`: exige login por e-mail autorizado (ou domínio `@cliente.com`).
   - **Labels *(opcional)*** — palavras-chave separadas por vírgula (ex.: `proposta, q4, comercial`).
4. Clique em **Publicar**. O artefato é criado na versão **`v1.0.0`** e abre imediatamente no visualizador.

### Forma B — Usando os Kits de Templates IA (`/templates`)
1. Acesse **Templates** no menu superior (acesso aberto, sem precisar fazer login).
2. Escolha entre os 4 modelos oficiais:
   - **Proposta Comercial Executiva** *(Markdown com Deck de Slides `---`)*
   - **Dashboard Executivo Interativo** *(HTML/CSS/JS responsivo com filtros e gráfico SVG)*
   - **Análise Executiva & Diagnóstico** *(Markdown + diagrama Mermaid)*
   - **RFC Técnica & Arquitetura (ADR)** *(Markdown + diagrama de sequência)*
3. Em cada card, você tem os **3 entregáveis prontos**:
   - **Baixar Exemplo (`.md` / `.html`):** arquivo completo de referência para inspecionar ou testar no Minerva.
   - **Baixar Contexto (`.md`):** guia técnico estruturado para anexar na sua IA (Claude, ChatGPT, Gemini ou Antigravity) garantindo padrão visual, seções ancoráveis e nota máxima no Quality Gate.
   - **Copiar Prompt** *(ou clicar em "Visualizar Kit & personalizar Prompt")*: prompt pronto para colar na IA com os seus dados reais e gerar o arquivo final para publicar em `/publish` ou via MCP.

### Forma C — Publicando direto da IA (Claude, Gemini, Antigravity, ChatGPT)
Veja o passo a passo completo no **[Guia MCP](./guia-mcp.md)**. Toda publicação via MCP entra automaticamente em **Rascunho** para sua revisão.

---

## 3. Curadoria (`Rascunho` → `Publicado`), Quality Gate e Diff

Sempre que uma versão nasce como **Rascunho** (via MCP, Template ou Editor), uma faixa amarela de curadoria aparece no topo do artefato:

1. **Verifique o Quality Gate (nota 0–100):**
   - Clique no botão **Quality Gate: XX/100** no banner para ver o checklist automático:
     - Detecção de segredos vazados (`sk-`, chaves AWS, tokens GitHub/Resend, senhas em URL);
     - Presença de `<meta name="viewport">` para celular/tablet;
     - Seções ancoráveis encontradas;
     - Links relativos quebrados (`./styles.css` faltando no pacote);
     - Peso total do pacote.
2. **Compare com a versão anterior (quando houver 2+ versões):**
   - Clique em **Comparar Diff** para ver o resumo de arquivos/seções alteradas e o diff linha a linha colorido.
3. **Aprove e publique com 1 clique:**
   - Clique em **Aprovar e Publicar vX.Y.Z**.
   - A partir desse momento, a versão passa a ser a oficial vista pelos `viewer`s (e os destinatários autorizados recebem e-mail de aviso se o Resend estiver ativo).

> **Regra de ouro:** se a versão `1.0.0` já está **Publicada** e você (ou sua IA) cria a `1.0.1` em **Rascunho**, seus clientes **continuam vendo a `1.0.0`** sem qualquer interrupção até você aprovar a `1.0.1`.

---

## 4. Compartilhando com Clientes no WhatsApp (com ou sem Restrição)

### Cenário 1 — Link aberto rápido (`Não-listado` ou `Público`)
1. Abra o artefato publicado e clique no botão azul **Link** no topo para copiar a URL (`/artifacts/seu-artefato`).
2. Para apontar direto para uma parte específica (ex.: *"Olha a seção de Investimento"*):
   - Clique em **Seções** no topo → clique em **`#link`** ao lado da seção desejada → cole no WhatsApp (`/artifacts/seu-artefato#investimento`).
3. Ao colar o link no WhatsApp, o Minerva gera automaticamente o card Open Graph em **PNG** (`/api/og`).

### Cenário 2 — Proposta confidencial (`Restrito` por e-mail ou `@domínio`)
1. No **Dashboard (`/`)**, clique no ícone de **Engrenagem / Gerenciar** do artefato (ou vincule o artefato a um **Projeto** em `/projects`).
2. Em **Controle de Acesso**, selecione **Restrito**.
3. Na aba **Permissões**, adicione:
   - Um e-mail específico: `diretor@cliente.com` (`Visualizador`) ou `joao@parceiro.com` (`Editor`); **ou**
   - Um domínio inteiro: `@cliente.com` (`Visualizador`) — qualquer pessoa daquela empresa conseguirá acessar via OTP.
4. Envie o link no WhatsApp:
   - A prévia do WhatsApp **nunca vaza** o título nem o conteúdo de artefatos restritos (exibe *"Artefato Restrito · Acesso Autorizado"*).
   - O cliente abre no celular, informa o e-mail, digita o código OTP de 6 dígitos (ou entra com Google/Microsoft) e lê imediatamente.

---

## 5. Trabalhando com Projetos / Coleções e Co-branding (`/projects`)

Use **Projetos** quando um cliente tiver várias entregas (ex.: Proposta + Dashboard + Documentação Técnica):

1. Acesse **Projetos** → **Novo Projeto**.
2. Preencha Nome, **Cliente / Parceiro**, **Logo do cliente (URL)** e **Cor de destaque** (ex.: `#0F766E`).
3. Clique no ícone de **Escudo** no card do projeto e cadastre os e-mails/domínios autorizados (`@cliente.com`).
4. Ao publicar artefatos selecionando esse Projeto:
   - Todos **herdam automaticamente** as permissões do projeto;
   - Todos exibem a **faixa de cor e o logo do cliente** no topo, no portal `/projects/<slug>` e no cabeçalho de impressão PDF;
   - Você pode compartilhar um único link do portal (`/projects/<slug>`) reunindo todas as entregas.

---

## 6. Conduzindo Reuniões no Minerva

| Recurso | Como acionar | Quando usar |
| :--- | :--- | :--- |
| **Analytics pré-reunião** | Botão **Analytics** no topo *(Owner/Editor)* | 10 min antes da call: veja no checklist quem já abriu a proposta, quem ainda não leu e quais seções tiveram mais tempo de leitura. |
| **Modo Apresentação** | Botão **Apresentar** / **Slides** ou tecla **`F`** | Oculta menus para compartilhar tela limpa. Navegue com **`←` / `→`** entre seções (ou slides `---` no Markdown) e saia com **`Esc`**. |
| **Comentários por Seção** | Botão **Comentários** ou ícone de balão no drawer de Seções | Registre dúvidas e decisões ancoradas na `#secao` e na versão SemVer. Filtre por **Abertos** e marque como **Resolvido** durante a call. |
| **Exportação PDF** | Botão **PDF** (impressora) no topo | Gera impressão limpa sem barras/menus, com cabeçalho executivo (Minerva × Cliente, versão e data). |
| **Visualizador de Dados / Mermaid** | Automático em arquivos `.csv`/`.tsv`/`.json` e `.mmd` | Busque, ordene e exporte tabelas CSV; dê zoom e baixe SVGs de diagramas Mermaid. |

---

## 7. Colaborando com um Editor em Versões SemVer

1. Conceda permissão de **`Editor`** para o colega (ex.: `joao@parceiro.com`) no artefato ou no Projeto.
2. O colega acessa o artefato, clica em **+ Nova versão** no topo (ou publica via MCP com sua chave `mnv_...`).
3. Ele envia os novos arquivos e escolhe o incremento SemVer:
   - **Patch** (`1.0.0 → 1.0.1`): ajustes pequenos e correções;
   - **Minor** (`1.0.1 → 1.1.0`): novas seções ou funcionalidades;
   - **Major** (`1.1.0 → 2.0.0`): reformulação completa.
4. A nova versão entra em **Rascunho**. Tanto o colega (criador da versão) quanto você (Owner) podem revisar o **Diff** e clicar em **Aprovar e Publicar**.

---

## 8. Perguntas Frequentes (FAQ)

- **Testei no celular e não abriu `localhost:4302`:** `localhost` aponta para o próprio celular. Na mesma rede Wi-Fi, use o endereço **Network** exibido no terminal ao iniciar o servidor (ex.: `http://192.168.0.151:4302`). Para acesso fora da sua rede, siga o [Guia de Deploy](./deploy-e-operacao.md).
- **Publiquei via MCP e o cliente diz que ainda vê a versão antiga:** toda publicação via MCP entra em **Rascunho**. Abra o link de revisão retornado pela IA e clique em **Aprovar e Publicar**.
- **Minha IA disse que não tem permissão para ler um artefato ou comentários:** por segurança, a leitura via MCP é **opt-in por artefato**. Abra o artefato no Dashboard (`/`) → ícone de gerenciar → ative **"Permitir leitura via MCP"** e salve.
- **Criei um HTML interativo, mas o botão "Seções" não apareceu:** adicione `id="minha-secao" data-minerva-section="Título da Seção"` nas tags `<section>` do seu HTML (ou peça para sua IA ler `minerva://guidelines/auronforge`).
