import type {
  ArtifactTemplateDefinition,
  ArtifactTemplateKit,
  ArtifactTemplateSummary,
} from "./types.js";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const AURONFORGE_TEMPLATES: ArtifactTemplateDefinition[] = [
  {
    id: "proposta-comercial",
    name: "Proposta Comercial Executiva",
    category: "comercial",
    type: "markdown",
    description:
      "Estrutura completa pronta para reunião de fechamento e Modo Apresentação (Deck com slides ---), cobrindo contexto, escopo, cronograma e investimento.",
    audience: "Diretoria, Compras & Parceiros",
    highlights: [
      "Pronta para Deck de Slides (---) e Exportação PDF",
      "Tabela comparativa de pacotes e cronograma por sprint",
      "Seções ancoráveis para enviar direto no WhatsApp",
    ],
    defaultLabels: ["proposta", "comercial", "auronforge"],
    sectionPreview: [
      "Sumário Executivo",
      "Diagnóstico & Objetivos",
      "Arquitetura da Entrega",
      "Cronograma & Marcos",
      "Investimento & Condições",
      "Próximos Passos",
    ],
    estimatedReadMinutes: 5,
    entryFile: "proposta.md",
    renderContent: ({ title, clientName, authorName, dateLabel }) => `# ${title}

> **Cliente:** ${clientName} · **Preparado por:** ${authorName} (AuronForge) · **Data:** ${dateLabel}

## Sumário Executivo

Esta proposta apresenta o plano de trabalho para acelerar os resultados estratégicos de **${clientName}** com entregas incrementais, governança transparente e acompanhamento contínuo via **Minerva by AuronForge**.

| Indicador-Chave | Linha de Base | Meta Esperada (90 dias) |
| :--- | :--- | :--- |
| Tempo de ciclo operacional | Manual / fragmentado | **-45% de retrabalho** |
| Visibilidade executiva | Relatórios estáticos | **Dashboards em tempo real** |
| Governança de entregas | Versões por e-mail/chat | **100% versionado (SemVer)** |

---

## Diagnóstico & Objetivos

### Dores Mapeadas
1. **Dispersão de informação:** análises e decisões distribuídas em planilhas e arquivos soltos.
2. **Baixa velocidade de alinhamento:** reuniões longas para localizar contexto antes de decidir.
3. **Risco de versão desatualizada:** dificuldade em saber qual entrega é a oficial.

### Objetivos do Projeto
- Consolidar entregáveis interativos com acesso controlado por e-mail.
- Reduzir o tempo de revisão entre times técnicos e executivos.
- Garantir trilha auditável de decisões, comentários e versões.

---

## Arquitetura da Entrega

\`\`\`mermaid
flowchart LR
  A[Discovery & Dados] --> B[Prototipação Assistida por IA]
  B --> C[Curadoria & Quality Gate]
  C --> D[Portal do Cliente Minerva]
  D --> E[Reunião Executiva & Aprovação]
\`\`\`

### Frentes incluídas
- **Frente 1 — Fundação & Discovery:** alinhamento de KPIs, personas e fontes de dados.
- **Frente 2 — Construção Iterativa:** entregas semanais em \`Rascunho\` com revisão por seção.
- **Frente 3 — Adoção & Handover:** documentação viva, treinamento e plano de evolução.

---

## Cronograma & Marcos

| Fase | Período | Entregável Principal | Critério de Aceite |
| :--- | :---: | :--- | :--- |
| **Sprint 1** | Semanas 1–2 | Blueprint + Protótipo Navegável | Validação com stakeholders |
| **Sprint 2** | Semanas 3–4 | Solução Integrada v1.0.0 | Testes E2E + Quality Gate ≥ 90 |
| **Sprint 3** | Semanas 5–6 | Rollout, PDF Executivo & Treinamento | Go-live assistido |

---

## Investimento & Condições

| Opção | Escopo | Prazo | Investimento |
| :--- | :--- | :---: | :---: |
| **Essencial** | Discovery + Entrega v1.0.0 + Documentação | 4 semanas | Sob consulta |
| **Completa (Recomendada)** | Essencial + Co-branding + Treinamento + 30d suporte | 6 semanas | Sob consulta |

> **Validade da proposta:** 15 dias corridos a partir de ${dateLabel}.

---

## Próximos Passos

1. Revisar e deixar comentários diretamente nas seções desejadas usando o painel **Comentários**.
2. Alinhar ajustes finos de escopo na reunião de validação.
3. Formalizar o aceite para kick-off imediato na próxima semana.
`,
    renderContextMarkdown: () => `# Contexto IA — Template: Proposta Comercial Executiva (Minerva · AuronForge)

> **Como usar este arquivo:** anexe este \`.md\` na sua IA favorita (Claude, ChatGPT, Gemini ou Antigravity) junto com o prompt de geração. Ele instrui o modelo a produzir uma **Proposta Comercial em Markdown** 100% compatível com o **Minerva by AuronForge** (Links Diretos para Seções, Deck de Slides, Diagrama Mermaid, Exportação PDF e Quality Gate 100/100).

## 1. Formato de Saída Obrigatório
- **Tipo de arquivo:** Markdown (\`.md\`), codificação UTF-8, pronto para upload direto em \`/publish\` ou publicação via MCP (\`minerva_publish_artifact\`).
- **Idioma e tom:** Português do Brasil (pt-BR), executivo, objetivo, orientado a valor e decisão (evite jargão técnico excessivo fora da seção de arquitetura).
- **Compatibilidade com Deck de Slides:** separe cada bloco principal com uma linha contendo apenas \`---\` para que o **Modo Apresentação (tecla F)** do Minerva transforme automaticamente a proposta em slides navegáveis com \`←\` / \`→\`.

## 2. Estrutura de Seções Obrigatória (Headings Ancoráveis)
O Minerva indexa automaticamente todos os títulos \`H1\`–\`H3\` para gerar **links diretos de seção** (\`/artifacts/<uuid>#secao\`). Mantenha esta sequência:

1. \`# <Título da Proposta>\` + blockquote inicial com **Cliente**, **Preparado por** e **Data**.
2. \`## Sumário Executivo\` — síntese em 1 parágrafo + tabela de indicadores-chave (*Linha de Base* vs *Meta Esperada*).
3. \`---\` + \`## Diagnóstico & Objetivos\` — subseções \`### Dores Mapeadas\` (lista numerada) e \`### Objetivos do Projeto\` (bullets objetivos).
4. \`---\` + \`## Arquitetura da Entrega\` — inclua **1 diagrama Mermaid** (\`\`\`mermaid flowchart LR ...\`\`\`) illustrando o fluxo da solução + bullets das frentes incluídas.
5. \`---\` + \`## Cronograma & Marcos\` — tabela Markdown com colunas: *Fase | Período | Entregável Principal | Critério de Aceite*.
6. \`---\` + \`## Investimento & Condições\` — tabela comparativa com 2 ou 3 opções (*Essencial* vs *Completa (Recomendada)*) + blockquote de validade da proposta e condições comerciais.
7. \`---\` + \`## Próximos Passos\` — 3 ações numeradas e objetivas orientando revisão via painel **Comentários** do Minerva e kick-off.

## 3. Regras de Qualidade (Quality Gate Minerva)
- **Zero segredos ou dados sensíveis internos:** nunca inclua chaves de API, tokens, senhas ou credenciais reais.
- **Mermaid válido:** use apenas \`flowchart LR\` ou \`flowchart TD\` com labels curtos entre colchetes \`A["Texto"]\` (evite parênteses sem aspas ou tags HTML dentro de nós Mermaid).
- **Tabelas limpas:** use alinhamento GFM (\`:---\`, \`:---:\`) e máximo de 4–5 colunas para excelente legibilidade em celular/tablet e impressão PDF.
- **Sem wrappers desnecessários:** devolva apenas o conteúdo final do arquivo \`.md\` (sem explicações antes/depois, pronto para salvar ou publicar).
`,
    renderPrompt: (vars) => {
      const client = vars?.clientName?.trim() || "[NOME DO CLIENTE / EMPRESA]";
      const topic = vars?.topic?.trim() || "[OBJETIVO DO PROJETO / SOLUÇÃO PROPOSTA]";
      return `Atue como Consultor Sênior da AuronForge. Usando rigorosamente o arquivo de contexto "proposta-comercial-contexto-ia.md" em anexo, gere uma Proposta Comercial Executiva completa em Markdown (.md) pronta para publicar no Minerva.

Dados reais para preencher a proposta:
- Cliente: ${client}
- Projeto / Tema: ${topic}
- Principais dores do cliente: [DESCREVA 2 A 3 DORES REAIS]
- Escopo e entregáveis desejados: [LISTE AS FRENTES OU ENTREGAS]
- Prazo estimado: [EX.: 6 SEMANAS / 3 SPRINTS]
- Opções de investimento e condições: [VALORES, FORMA DE PAGAMENTO E VALIDADE]
- Responsável / Autor: [SEU NOME]

Requisitos obrigatórios:
1. Siga exatamente a estrutura de seções e os separadores de slides (---) definidos no contexto.
2. Inclua 1 diagrama Mermaid (flowchart LR) representando a jornada da entrega.
3. Devolva o arquivo Markdown completo pronto para salvar como proposta.md (ou publicar via MCP no Minerva em Rascunho).`;
    },
  },
  {
    id: "dashboard-executivo",
    name: "Dashboard Executivo Interativo",
    category: "executivo",
    type: "html",
    description:
      "Painel HTML/CSS/JS interativo no padrão Prisma Editorial Tech AuronForge, 100% responsivo (mobile/tablet/desktop), com filtros dinâmicos e gráficos SVG sem dependências externas.",
    audience: "Liderança, Clientes & Operações",
    highlights: [
      "HTML/CSS/JS responsivo sem CDN externo (funciona offline e em sandbox)",
      "Filtros interativos por trimestre com atualização de KPIs e gráfico SVG",
      "Marcação data-minerva-section pronta para links diretos e Modo Apresentação",
    ],
    defaultLabels: ["dashboard", "kpi", "executivo"],
    sectionPreview: [
      "Visão Geral & KPIs",
      "Evolução de Receita & Eficiência",
      "Performance por Iniciativa",
      "Decisões & Plano de Ação",
    ],
    estimatedReadMinutes: 4,
    entryFile: "index.html",
    renderContent: ({ title, clientName, authorName, dateLabel }) => {
      const safeTitle = escapeHtml(title);
      const safeClient = escapeHtml(clientName);
      const safeAuthor = escapeHtml(authorName);
      const safeDate = escapeHtml(dateLabel);
      return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle} — AuronForge</title>
  <style>
    :root {
      --bg: #f8fafc;
      --surface: #ffffff;
      --border: #e2e8f0;
      --fg: #101419;
      --muted: #52606d;
      --petrol: #006b95;
      --cyan: #00a6e2;
      --gold: #ffc400;
      --success: #0d9488;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--fg);
      line-height: 1.5;
    }
    .wrap { max-width: 1120px; margin: 0 auto; padding: 24px 16px 64px; }
    .hero {
      background: linear-gradient(135deg, #101419 0%, #004e6e 100%);
      color: #fff;
      border-radius: 16px;
      padding: 28px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #71d1f6;
    }
    .diamond { width: 8px; height: 8px; background: var(--gold); transform: rotate(45deg); display: inline-block; }
    h1 { margin: 8px 0 4px; font-size: clamp(1.5rem, 3vw, 2.1rem); letter-spacing: -0.03em; }
    .meta { font-size: 13px; color: #cbd5e1; margin: 0; }
    .tabs { display: flex; gap: 6px; flex-wrap: wrap; }
    .tab {
      border: 1px solid rgba(255,255,255,0.22);
      background: rgba(255,255,255,0.08);
      color: #fff;
      padding: 7px 14px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .tab.active { background: var(--cyan); border-color: var(--cyan); color: #0b1924; }
    section { margin-top: 28px; scroll-margin-top: 24px; }
    .sec-title { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 12px; display: flex; align-items: center; gap: 8px; }
    .grid-4 { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 18px;
    }
    .kpi-label { font-size: 12px; color: var(--muted); font-weight: 600; }
    .kpi-val { font-size: 28px; font-weight: 800; letter-spacing: -0.03em; margin-top: 6px; color: var(--fg); }
    .kpi-delta { font-size: 12px; font-weight: 600; color: var(--success); margin-top: 4px; }
    .chart-box { width: 100%; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 11px 12px; border-bottom: 1px solid var(--border); }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); background: #f1f5f9; }
    .pill { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 11px; font-weight: 600; }
    .pill-ok { background: #ccfbf1; color: #0f766e; }
    .pill-warn { background: #fef3c7; color: #b45309; }
    .actions-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
    @media print {
      body { background: #fff; }
      .tabs { display: none; }
      .hero { background: #101419 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="hero">
      <div>
        <span class="eyebrow"><span class="diamond"></span> AuronForge · Painel Executivo</span>
        <h1>${safeTitle}</h1>
        <p class="meta">Cliente: ${safeClient} · Responsável: ${safeAuthor} · Atualizado em ${safeDate}</p>
      </div>
      <div class="tabs" role="tablist" aria-label="Período">
        <button class="tab active" data-q="q1">Q1</button>
        <button class="tab" data-q="q2">Q2</button>
        <button class="tab" data-q="q3">Q3</button>
        <button class="tab" data-q="ytd">Consolidado</button>
      </div>
    </header>

    <section id="visao-geral" data-minerva-section="Visão Geral & KPIs">
      <h2 class="sec-title">Visão Geral &amp; KPIs</h2>
      <div class="grid-4" id="kpi-grid"></div>
    </section>

    <section id="evolucao" data-minerva-section="Evolução de Receita & Eficiência">
      <h2 class="sec-title">Evolução de Receita &amp; Eficiência</h2>
      <div class="card chart-box">
        <svg id="trend-svg" viewBox="0 0 720 220" width="100%" height="220" role="img" aria-label="Gráfico de evolução"></svg>
      </div>
    </section>

    <section id="iniciativas" data-minerva-section="Performance por Iniciativa">
      <h2 class="sec-title">Performance por Iniciativa</h2>
      <div class="card" style="overflow-x:auto;">
        <table>
          <thead>
            <tr>
              <th>Iniciativa</th>
              <th>Owner</th>
              <th>Avanço</th>
              <th>Impacto Estimado</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody id="initiatives-body"></tbody>
        </table>
      </div>
    </section>

    <section id="decisoes" data-minerva-section="Decisões & Plano de Ação">
      <h2 class="sec-title">Decisões &amp; Plano de Ação</h2>
      <div class="actions-grid">
        <div class="card">
          <div class="kpi-label">Prioridade 1</div>
          <p style="margin:6px 0 0;font-size:14px;"><strong>Expandir automação de propostas</strong> para reduzir o ciclo comercial de 11 para 5 dias úteis.</p>
        </div>
        <div class="card">
          <div class="kpi-label">Prioridade 2</div>
          <p style="margin:6px 0 0;font-size:14px;"><strong>Padronizar revisão assíncrona</strong> com comentários por seção antes dos comitês executivos.</p>
        </div>
        <div class="card">
          <div class="kpi-label">Próximo Comitê</div>
          <p style="margin:6px 0 0;font-size:14px;"><strong>Revisão quinzenal</strong> com indicadores atualizados e plano de expansão para a fase seguinte.</p>
        </div>
      </div>
    </section>
  </div>

  <script>
    const DATA = {
      q1: {
        kpis: [
          { label: "Receita Influenciada", value: "R$ 1,42M", delta: "+14,2% vs meta" },
          { label: "Eficiência Operacional", value: "88,4%", delta: "+6,1 p.p." },
          { label: "NPS de Stakeholders", value: "74", delta: "Zona de Excelência" },
          { label: "Ciclo Médio de Decisão", value: "4,2 dias", delta: "-38% vs trimestre anterior" }
        ],
        bars: [
          { label: "Jan", v: 62 }, { label: "Fev", v: 74 }, { label: "Mar", v: 89 }
        ],
        rows: [
          ["Automação de Diagnósticos", "Operações", "92%", "R$ 480k/ano", "ok", "No Prazo"],
          ["Portal do Cliente Minerva", "AuronForge", "100%", "R$ 320k/ano", "ok", "Entregue"],
          ["Integração CRM & BI", "Dados", "68%", "R$ 620k/ano", "warn", "Atenção"]
        ]
      },
      q2: {
        kpis: [
          { label: "Receita Influenciada", value: "R$ 1,86M", delta: "+21,0% vs meta" },
          { label: "Eficiência Operacional", value: "91,7%", delta: "+3,3 p.p." },
          { label: "NPS de Stakeholders", value: "79", delta: "+5 pts vs Q1" },
          { label: "Ciclo Médio de Decisão", value: "3,4 dias", delta: "-19% vs Q1" }
        ],
        bars: [
          { label: "Abr", v: 81 }, { label: "Mai", v: 93 }, { label: "Jun", v: 100 }
        ],
        rows: [
          ["Automação de Diagnósticos", "Operações", "100%", "R$ 540k/ano", "ok", "Entregue"],
          ["Expansão Dashboards IA", "AuronForge", "85%", "R$ 680k/ano", "ok", "No Prazo"],
          ["Integração CRM & BI", "Dados", "90%", "R$ 640k/ano", "ok", "No Prazo"]
        ]
      },
      q3: {
        kpis: [
          { label: "Receita Influenciada", value: "R$ 2,24M", delta: "+26,4% vs meta" },
          { label: "Eficiência Operacional", value: "94,2%", delta: "+2,5 p.p." },
          { label: "NPS de Stakeholders", value: "83", delta: "+4 pts vs Q2" },
          { label: "Ciclo Médio de Decisão", value: "2,8 dias", delta: "-17% vs Q2" }
        ],
        bars: [
          { label: "Jul", v: 88 }, { label: "Ago", v: 95 }, { label: "Set", v: 108 }
        ],
        rows: [
          ["Escala Multi-Cliente", "AuronForge", "94%", "R$ 910k/ano", "ok", "No Prazo"],
          ["Analytics por Seção", "Produto", "100%", "R$ 420k/ano", "ok", "Entregue"],
          ["Governança SSO Hub", "Segurança", "76%", "Compliance", "warn", "Em Validação"]
        ]
      },
      ytd: {
        kpis: [
          { label: "Receita Acumulada", value: "R$ 5,52M", delta: "+20,8% acima do plano" },
          { label: "Eficiência Média", value: "91,4%", delta: "+11,9 p.p. no ano" },
          { label: "NPS Médio", value: "79", delta: "Consistência alta" },
          { label: "Economia de Horas", value: "1.420 h", delta: "≈ 8,8 FTE-mês" }
        ],
        bars: [
          { label: "Jan", v: 62 }, { label: "Fev", v: 74 }, { label: "Mar", v: 89 },
          { label: "Abr", v: 81 }, { label: "Mai", v: 93 }, { label: "Jun", v: 100 },
          { label: "Jul", v: 88 }, { label: "Ago", v: 95 }, { label: "Set", v: 108 }
        ],
        rows: [
          ["Automação de Diagnósticos", "Operações", "100%", "R$ 540k/ano", "ok", "Entregue"],
          ["Portal & Curadoria Minerva", "AuronForge", "100%", "R$ 1,23M/ano", "ok", "Entregue"],
          ["Integração CRM & BI", "Dados", "90%", "R$ 640k/ano", "ok", "No Prazo"],
          ["Governança SSO Hub", "Segurança", "76%", "Compliance", "warn", "Em Validação"]
        ]
      }
    };

    function render(key) {
      const d = DATA[key];
      document.getElementById("kpi-grid").innerHTML = d.kpis.map(k =>
        '<div class="card"><div class="kpi-label">' + k.label + '</div><div class="kpi-val">' + k.value + '</div><div class="kpi-delta">' + k.delta + '</div></div>'
      ).join("");

      const max = Math.max(...d.bars.map(b => b.v), 100);
      const step = 660 / d.bars.length;
      const barW = Math.min(54, step * 0.56);
      const svg = document.getElementById("trend-svg");
      svg.innerHTML = d.bars.map((b, i) => {
        const h = Math.round((b.v / max) * 145);
        const x = Math.round(35 + i * step + (step - barW) / 2);
        const y = 175 - h;
        const fill = i === d.bars.length - 1 ? "#00a6e2" : "#006b95";
        return '<rect x="' + x + '" y="' + y + '" width="' + barW + '" height="' + h + '" rx="6" fill="' + fill + '" />' +
          '<text x="' + (x + barW / 2) + '" y="' + (y - 6) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#101419">' + b.v + '</text>' +
          '<text x="' + (x + barW / 2) + '" y="198" text-anchor="middle" font-size="11" fill="#52606d">' + b.label + '</text>';
      }).join("");

      document.getElementById("initiatives-body").innerHTML = d.rows.map(r =>
        '<tr><td><strong>' + r[0] + '</strong></td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td><td><span class="pill ' + (r[4] === "ok" ? "pill-ok" : "pill-warn") + '">' + r[5] + '</span></td></tr>'
      ).join("");
    }

    document.querySelectorAll(".tab").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        render(btn.dataset.q);
      });
    });
    render("q1");
  </script>
</body>
</html>`;
    },
    renderContextMarkdown: () => `# Contexto IA — Template: Dashboard Executivo Interativo (Minerva · AuronForge)

> **Como usar este arquivo:** anexe este \`.md\` na sua IA favorita (Claude, ChatGPT, Gemini ou Antigravity) junto com o prompt de geração. Ele garante que o **HTML/CSS/JS** gerado respeite a identidade **Prisma Editorial Tech (AuronForge)**, funcione perfeitamente no **sandbox isolado do Minerva** (mobile, tablet e desktop) e atinja nota alta no **Quality Gate**.

## 1. Formato de Saída Obrigatório
- **Arquivo único autocontido:** \`index.html\` completo (\`<!DOCTYPE html>\` + \`<style>\` + \`<script>\`), sem depender de CDNs externos (Chart.js CDN, Tailwind CDN, Google Fonts externas podem falhar offline ou em redes corporativas).
- **Responsividade obrigatória:** inclua \`<meta name="viewport" content="width=device-width, initial-scale=1.0" />\` no \`<head>\` e use CSS Grid fluido (\`repeat(auto-fit, minmax(210px, 1fr))\`) + \`overflow-x: auto\` em tabelas.
- **Sandbox-safe:** o Minerva executa HTML em origem opaca (sem \`allow-same-origin\`). **Não use** \`localStorage\`, \`sessionStorage\`, \`document.cookie\` nem requisições a APIs privadas externas. Mantenha os dados estruturados em um objeto \`const DATA = { ... }\` dentro do \`<script>\`.

## 2. Identidade Visual AuronForge (Prisma Editorial Tech)
Use os tokens abaixo no \`:root\`:
- Fundo página: \`#f8fafc\` · Superfície cards: \`#ffffff\` · Borda: \`#e2e8f0\`
- Texto principal: \`#101419\` · Texto secundário: \`#52606d\`
- Hero dark executivo: \`linear-gradient(135deg, #101419 0%, #004e6e 100%)\`
- Primária Petrol: \`#006b95\` · Destaque Cyan: \`#00a6e2\` · Destaque Claro: \`#71d1f6\`
- Acento Focal AuronForge Gold: \`#ffc400\` (losango \`transform: rotate(45deg)\` no eyebrow)
- Sucesso: \`#0d9488\` · Atenção: \`#b45309\` · Tipografia: \`Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif\`

## 3. Marcação de Seções do Minerva (Obrigatória!)
Para que os **Links Diretos para Seções (\`#secao\`)**, o **Modo Apresentação (\`F\`)** e o **Analytics por Seção** funcionem automaticamente no Minerva, envolva cada bloco em uma tag \`<section>\` com \`id\` único (kebab-case) e atributo \`data-minerva-section\`:

\`\`\`html
<section id="visao-geral" data-minerva-section="Visão Geral & KPIs">...</section>
<section id="evolucao" data-minerva-section="Evolução & Tendência">...</section>
<section id="detalhamento" data-minerva-section="Detalhamento por Iniciativa">...</section>
<section id="decisoes" data-minerva-section="Decisões & Plano de Ação">...</section>
\`\`\`

## 4. Interatividade, Gráficos & Impressão PDF
- **Filtros interativos:** inclua abas/filtros no cabeçalho (ex.: por trimestre, região ou cenário) que atualizam dinamicamente KPIs, gráfico SVG e tabela.
- **Gráficos SVG nativos:** renderize barras, linhas ou comparativos em \`<svg viewBox="0 0 720 220" width="100%">\` com rótulos legíveis.
- **Exportação PDF limpa:** adicione \`@media print\` ocultando botões de filtro e mantendo \`-webkit-print-color-adjust: exact; print-color-adjust: exact;\`.
- **Quality Gate:** não deixe links relativos quebrados (\`./style.css\` inexistente) nem chaves/tokens no código.
`,
    renderPrompt: (vars) => {
      const client = vars?.clientName?.trim() || "[NOME DO CLIENTE / ÁREA]";
      const topic = vars?.topic?.trim() || "[TEMA DO DASHBOARD · EX.: PERFORMANCE COMERCIAL Q1–Q3]";
      return `Atue como Especialista em Visualização de Dados e UI da AuronForge. Usando rigorosamente o arquivo de contexto "dashboard-executivo-contexto-ia.md" em anexo, crie um Dashboard Executivo Interativo em arquivo único (index.html) pronto para publicar no Minerva.

Dados reais para alimentar o dashboard:
- Cliente / Organização: ${client}
- Título / Recorte do Dashboard: ${topic}
- Períodos ou filtros desejados (abas): [EX.: Q1, Q2, Q3, Consolidado]
- KPIs principais (com valores e variação): [COLE AQUI SEUS NÚMEROS / MÉTRICAS]
- Série temporal ou comparativo para o gráfico SVG: [COLE OS DADOS POR MÊS/CATEGORIA]
- Linhas da tabela de iniciativas / projetos: [NOME, OWNER, AVANÇO, IMPACTO, STATUS]
- Principais decisões ou alertas para o bloco final: [LISTE 2 A 3 PONTOS]

Requisitos obrigatórios:
1. Arquivo único index.html 100% autocontido (sem CDNs externos, sem localStorage).
2. Todas as 4 seções marcadas com id + data-minerva-section="...".
3. Paleta Prisma Editorial Tech AuronForge, 100% responsivo para celular/tablet e pronto para PDF (@media print).
4. Devolva apenas o código HTML completo pronto para salvar como index.html.`;
    },
  },
  {
    id: "analise-executiva",
    name: "Análise Executiva & Diagnóstico",
    category: "analise",
    type: "markdown",
    description:
      "Relatório estruturado para decisões de negócio: síntese executiva, diagnóstico com diagrama Mermaid, matriz de prioridades e plano de ação 30/60/90 dias.",
    audience: "C-Level, Produto & Consultoria",
    highlights: [
      "Diagrama Mermaid de causa-efeito renderizado nativamente",
      "Matriz de Impacto vs. Esforço pronta para discussão",
      "Plano 30/60/90 dias com responsáveis claros",
    ],
    defaultLabels: ["analise", "diagnostico", "estrategia"],
    sectionPreview: [
      "Síntese Executiva",
      "Mapa de Causas & Gargalos",
      "Matriz de Prioridades",
      "Riscos & Mitigações",
      "Plano de Ação 30/60/90",
    ],
    estimatedReadMinutes: 6,
    entryFile: "analise-executiva.md",
    renderContent: ({ title, clientName, authorName, dateLabel }) => `# ${title}

> **Organização:** ${clientName} · **Autor:** ${authorName} · **Data:** ${dateLabel}

## Síntese Executiva

Esta análise consolida os principais achados do diagnóstico conduzido junto a **${clientName}**, priorizando ações de maior retorno no curto prazo e estabelecendo governança para o próximo ciclo.

### Principais Conclusões
- **Ganho rápido identificado:** padronizar fluxos recorrentes libera capacidade imediata da equipe.
- **Gargalo crítico:** falta de visibilidade consolidada entre áreas gera decisões reativas.
- **Recomendação central:** iniciar por 2 ondas enxutas com métricas semanais verificáveis.

## Mapa de Causas & Gargalos

\`\`\`mermaid
flowchart TD
  A[Dados Fragmentados] --> D[Baixa Velocidade de Decisão]
  B[Processos Manuais] --> D
  C[Ausência de Dono por KPI] --> D
  D --> E[Perda de Margem & Retrabalho]
\`\`\`

## Matriz de Prioridades

| Iniciativa | Impacto | Esforço | Horizonte | Recomendação |
| :--- | :---: | :---: | :---: | :--- |
| Automação de relatórios semanais | Alto | Baixo | 30 dias | **Executar imediatamente** |
| Centralização de KPIs em painel único | Alto | Médio | 60 dias | **Prioridade Q1** |
| Redesenho de integrações legadas | Médio | Alto | 90+ dias | **Planejar para Onda 2** |

## Riscos & Mitigações

- **Resistência à mudança:** envolver líderes operacionais desde o primeiro rascunho.
- **Qualidade de dados na origem:** aplicar validações automáticas antes da publicação executiva.
- **Escopo elástico:** manter releases quinzenais com critério claro de aceite.

## Plano de Ação 30/60/90

1. **Dias 1–30:** validar diagnóstico, definir donos dos indicadores e entregar o primeiro piloto.
2. **Dias 31–60:** expandir para times adjacentes e automatizar coleta de métricas.
3. **Dias 61–90:** revisar ROI real, ajustar governança e formalizar o roadmap do trimestre seguinte.
`,
    renderContextMarkdown: () => `# Contexto IA — Template: Análise Executiva & Diagnóstico (Minerva · AuronForge)

> **Como usar este arquivo:** anexe este \`.md\` na sua IA favorita (Claude, ChatGPT, Gemini ou Antigravity) junto com o prompt de geração para criar um **Relatório de Análise Executiva** pronto para leitura no celular, comentários por seção e PDF executivo no **Minerva by AuronForge**.

## 1. Formato de Saída Obrigatório
- **Tipo de arquivo:** Markdown (\`.md\`) UTF-8 com GFM (GitHub Flavored Markdown) e 1 diagrama **Mermaid** nativo.
- **Estilo editorial:** pirâmide de Minto (comece pela conclusão e recomendação central logo na *Síntese Executiva*, antes de detalhar causas e evidências).
- **Leitura escaneável:** parágrafos curtos (máx. 3 linhas), bullets com termos-chave em **negrito** e tabelas comparativas objetivas.

## 2. Estrutura de Seções Obrigatória (Headings Ancoráveis)
1. \`# <Título da Análise>\` + blockquote de metadados (**Organização**, **Autor**, **Data**).
2. \`## Síntese Executiva\` — resposta direta em 1 parágrafo + \`### Principais Conclusões\` (3 bullets de alto impacto).
3. \`## Mapa de Causas & Gargalos\` — inclua **1 diagrama Mermaid** (\`\`\`mermaid flowchart TD ...\`\`\`) conectando causas-raiz aos impactos no negócio.
4. \`## Matriz de Prioridades\` — tabela com colunas: *Iniciativa | Impacto | Esforço | Horizonte | Recomendação*.
5. \`## Riscos & Mitigações\` — bullets no formato \`**Risco:** mitigação objetiva\`.
6. \`## Plano de Ação 30/60/90\` — lista numerada clara para Dias 1–30, Dias 31–60 e Dias 61–90 com donos e entregas verificáveis.

## 3. Regras de Qualidade (Quality Gate Minerva)
- **Mermaid válido:** use \`flowchart TD\` com labels simples entre colchetes \`A["Texto"]\`.
- **Sem dados fictícios ocultos:** quando faltar algum dado real do usuário, sinalize explicitamente como \`[A confirmar]\` em vez de inventar métricas silenciosamente.
- **Zero segredos ou credenciais:** nunca inclua senhas, chaves ou dados pessoais sensíveis não autorizados.
- **Pronto para publicação:** retorne apenas o Markdown final pronto para salvar como \`analise-executiva.md\`.
`,
    renderPrompt: (vars) => {
      const client = vars?.clientName?.trim() || "[NOME DA ORGANIZAÇÃO / ÁREA]";
      const topic = vars?.topic?.trim() || "[TEMA DO DIAGNÓSTICO / PROBLEMA ANALISADO]";
      return `Atue como Estrategista e Analista Executivo Sênior da AuronForge. Usando rigorosamente o arquivo de contexto "analise-executiva-contexto-ia.md" em anexo, produza uma Análise Executiva & Diagnóstico completa em Markdown (.md) pronta para publicar no Minerva.

Insumos reais para a análise:
- Organização / Cliente: ${client}
- Tema / Problema analisado: ${topic}
- Contexto e fatos observados (dados, entrevistas, métricas): [COLE AQUI SUAS ANOTAÇÕES OU DADOS BRUTOS]
- Restrições conhecidas (orçamento, prazo, equipe): [DESCREVA RESTRIÇÕES]
- Decisão esperada na reunião: [EX.: APROVAR PLANO DE 90 DIAS / PRIORIZAR 2 INICIATIVAS]

Requisitos obrigatórios:
1. Aplique a estrutura de 5 seções do contexto (começando pela Síntese Executiva).
2. Inclua 1 diagrama Mermaid (flowchart TD) mapeando causas-raiz e gargalos.
3. Preencha a Matriz de Prioridades e o Plano de Ação 30/60/90 com recomendações concretas.
4. Devolva apenas o conteúdo Markdown final pronto para salvar como analise-executiva.md.`;
    },
  },
  {
    id: "rfc-tecnica",
    name: "RFC Técnica & Arquitetura (ADR)",
    category: "engenharia",
    type: "markdown",
    description:
      "Documento técnico para alinhamento de engenharia: contexto, arquitetura em Mermaid, alternativas avaliadas, segurança, observabilidade e estratégia de rollout.",
    audience: "Engenharia, Arquitetura & Tech Leads",
    highlights: [
      "Diagrama Mermaid de arquitetura pronto para revisão técnica",
      "Tabela estruturada de trade-offs e alternativas descartadas",
      "Checklist de segurança, migração e rollback",
    ],
    defaultLabels: ["rfc", "arquitetura", "engenharia"],
    sectionPreview: [
      "Contexto & Problema",
      "Arquitetura Proposta",
      "Alternativas & Trade-offs",
      "Segurança & Observabilidade",
      "Plano de Rollout & Rollback",
    ],
    estimatedReadMinutes: 7,
    entryFile: "rfc-arquitetura.md",
    renderContent: ({ title, clientName, authorName, dateLabel }) => `# RFC: ${title}

> **Status:** Em Revisão (Rascunho) · **Contexto:** ${clientName} · **Autor:** ${authorName} · **Data:** ${dateLabel}

## Contexto & Problema

Descreva aqui a motivação técnica, os gargalos atuais de escala/confiabilidade e as restrições de negócio que motivam esta decisão arquitetural.

### Requisitos Não-Funcionais
- **Latência p95:** < 200ms nas rotas críticas de leitura.
- **Disponibilidade:** ≥ 99,9% com degradação graciosa.
- **Segurança:** isolamento estrito de credenciais e princípio do menor privilégio.

## Arquitetura Proposta

\`\`\`mermaid
sequenceDiagram
  participant Client as Cliente / CLI
  participant Edge as Gateway / Subdomínio
  participant App as Serviço Principal
  participant DB as PostgreSQL
  participant Obj as Object Storage (S3/R2)

  Client->>Edge: Requisição autenticada (SSO / API Key)
  Edge->>App: Roteamento por tenant/subdomínio
  App->>DB: Consulta metadados & permissões
  App->>Obj: Leitura/gravação de bundle
  App-->>Client: Resposta segura + Telemetria
\`\`\`

## Alternativas & Trade-offs

| Alternativa | Prós | Contras | Decisão |
| :--- | :--- | :--- | :---: |
| **A: Arquitetura Proposta (Híbrida)** | Baixo acoplamento, fácil migração local → cloud | Exige contrato claro entre adaptadores | **Escolhida** |
| **B: Monolito com storage em banco** | Setup mais simples | Crescimento de custo e I/O em blobs grandes | Descartada |
| **C: Serviço externo proprietário** | Menos código inicial | Lock-in e custo variável alto | Descartada |

## Segurança & Observabilidade

- **Autenticação:** cookies \`HttpOnly\`, tokens HMAC com expiração curta e validação \`timingSafeEqual\`.
- **Auditoria:** eventos críticos registrados com timestamp ISO, ator e versão.
- **Métricas:** taxa de erro HTTP, tempo de resposta por rota e uso de armazenamento.

## Plano de Rollout & Rollback

1. **Fase 1 (Canary):** habilitar via feature flag em ambiente de staging e validar E2E.
2. **Fase 2 (Produção Gradual):** liberar para projetos internos e monitorar métricas por 48h.
3. **Rollback:** manter compatibilidade retroativa no banco e permitir retorno imediato via variável de ambiente.
`,
    renderContextMarkdown: () => `# Contexto IA — Template: RFC Técnica & Arquitetura / ADR (Minerva · AuronForge)

> **Como usar este arquivo:** anexe este \`.md\` na sua IA favorita (Claude, ChatGPT, Gemini ou Antigravity) junto com o prompt de geração para produzir uma **RFC Técnica / ADR** estruturada e pronta para revisão de engenharia no **Minerva by AuronForge**.

## 1. Formato de Saída Obrigatório
- **Tipo de arquivo:** Markdown (\`.md\`) UTF-8 com GFM, blocos de código tipados (quando necessário) e **1 diagrama Mermaid** de arquitetura/sequência.
- **Tom:** técnico, preciso, explícito sobre trade-offs, limites de escala, segurança e plano de rollback.

## 2. Estrutura de Seções Obrigatória (Headings Ancoráveis)
1. \`# RFC: <Título da Proposta Técnica>\` + blockquote com **Status**, **Contexto**, **Autor** e **Data**.
2. \`## Contexto & Problema\` — motivação técnica, gargalos atuais + \`### Requisitos Não-Funcionais\` (latência, disponibilidade, segurança, custo).
3. \`## Arquitetura Proposta\` — descrição objetiva dos componentes + **1 diagrama Mermaid** (\`sequenceDiagram\` ou \`flowchart LR\`) mostrando o fluxo ponta a ponta.
4. \`## Alternativas & Trade-offs\` — tabela comparativa obrigatória (*Alternativa | Prós | Contras | Decisão*) com pelo menos 2 alternativas descartadas e justificativa clara.
5. \`## Segurança & Observabilidade\` — autenticação/autorização, proteção de dados, logs, métricas e alertas.
6. \`## Plano de Rollout & Rollback\` — fases de entrega incremental (Canary → Gradual) e procedimento objetivo de reversão sem perda de dados.

## 3. Regras de Qualidade (Quality Gate Minerva)
- **Zero segredos reais:** use sempre placeholders como \`<API_KEY>\` ou \`process.env.SECRET\` em exemplos de código (o Quality Gate do Minerva reprova tokens reais!).
- **Mermaid válido:** teste mentalmente a sintaxe (\`sequenceDiagram\` com \`participant Alias as Nome\` ou \`flowchart LR\`).
- **Seções limpas:** use \`##\` para cada bloco principal para habilitar **Links Diretos para Seções** e **Comentários ancorados** durante o review técnico.
- **Pronto para publicação:** devolva apenas o conteúdo final de \`rfc-arquitetura.md\`.
`,
    renderPrompt: (vars) => {
      const client = vars?.clientName?.trim() || "[SISTEMA / TIME / PRODUTO]";
      const topic = vars?.topic?.trim() || "[DECISÃO ARQUITETURAL OU FEATURE TÉCNICA]";
      return `Atue como Staff Software Architect da AuronForge. Usando rigorosamente o arquivo de contexto "rfc-tecnica-contexto-ia.md" em anexo, escreva uma RFC Técnica & Arquitetura (ADR) completa em Markdown (.md) pronta para revisão no Minerva.

Dados reais da proposta técnica:
- Sistema / Produto: ${client}
- Proposta / Decisão Técnica: ${topic}
- Problema atual ou gargalo: [DESCREVA O PROBLEMA, ESCALA OU DÍVIDA TÉCNICA]
- Stack e restrições existentes: [EX.: NEXT.JS, POSTGRESQL, S3/R2, ZERO DEPENDÊNCIAS PESADAS]
- Alternativas que você já considerou: [LISTE 2 A 3 OPÇÕES]
- Requisitos críticos (SLA, latência, segurança): [INFORME OS REQUISITOS]

Requisitos obrigatórios:
1. Siga as 5 seções obrigatórias do contexto com rigor técnico.
2. Inclua 1 diagrama Mermaid (sequenceDiagram ou flowchart LR) detalhando o fluxo entre componentes.
3. Preencha a tabela de Alternativas & Trade-offs e um plano concreto de Rollout & Rollback.
4. Nunca insira credenciais reais; devolva apenas o Markdown final pronto para salvar como rfc-arquitetura.md.`;
    },
  },
];

export function listArtifactTemplates(): ArtifactTemplateSummary[] {
  return AURONFORGE_TEMPLATES.map(
    ({
      entryFile: _entry,
      renderContent: _render,
      renderContextMarkdown: _ctx,
      renderPrompt: _prompt,
      ...summary
    }) => summary
  );
}

export function getArtifactTemplateById(id: string): ArtifactTemplateDefinition | null {
  return AURONFORGE_TEMPLATES.find((t) => t.id === id) ?? null;
}

export function buildArtifactTemplateKit(
  id: string,
  vars?: { clientName?: string; topic?: string }
): ArtifactTemplateKit | null {
  const tpl = getArtifactTemplateById(id);
  if (!tpl) return null;

  const {
    entryFile,
    renderContent,
    renderContextMarkdown,
    renderPrompt,
    ...summary
  } = tpl;

  const ext = tpl.type === "html" ? "html" : "md";
  const dateLabel = new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return {
    template: summary,
    entryFile,
    exampleFilename: `${tpl.id}-exemplo.${ext}`,
    contextFilename: `${tpl.id}-contexto-ia.md`,
    promptFilename: `${tpl.id}-prompt.md`,
    exampleContent: renderContent({
      title: vars?.topic?.trim() || tpl.name,
      clientName: vars?.clientName?.trim() || "Acme Corp (Exemplo)",
      authorName: "Equipe AuronForge",
      dateLabel,
    }),
    contextMarkdown: renderContextMarkdown(),
    promptText: renderPrompt(vars),
  };
}

export function listArtifactTemplateKits(): ArtifactTemplateKit[] {
  return AURONFORGE_TEMPLATES.map((t) => buildArtifactTemplateKit(t.id)!);
}
