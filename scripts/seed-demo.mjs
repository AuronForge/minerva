#!/usr/bin/env node
/**
 * Seeds a showcase AuronForge Project + 2 published artifacts (HTML Dashboard with data-minerva-section + Rich Markdown with Mermaid)
 */
const BASE_URL = (process.env.MINERVA_URL || "http://localhost:4302").replace(/\/+$/, "");
const API_KEY = process.env.MINERVA_API_KEY || "minerva-dev-key-local";

async function api(path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`${path} failed (${res.status}): ${data.error || res.statusText}`);
  return data;
}

async function main() {
  // 1. Create a showcase Project
  const project = await api("/api/projects", {
    name: "AuronForge · Demonstração Minerva",
    slug: "auronforge-demo",
    clientName: "AuronForge",
    description: "Coleção inicial demonstrando Links Diretos para Seções, Modo Apresentação, Curadoria SemVer e MCP.",
  });
  console.log(`Project: ${project.name} -> ${project.url}`);

  // 2. Rich Markdown Doc (Published 1.0.0)
  const md = await api("/api/artifacts", {
    title: "Guia Executivo — Projeto Minerva",
    slug: "guia-executivo-minerva",
    projectSlug: "auronforge-demo",
    type: "markdown",
    accessMode: "public",
    status: "published",
    version: "1.0.0",
    labels: ["auronforge", "documentacao", "mermaid"],
    description: "Visão de arquitetura, curadoria SemVer e integração MCP do primeiro módulo do Hub AuronForge.",
    content: `# Guia Executivo — Projeto Minerva

> Primeiro módulo do **Hub de Ferramentas de IA da AuronForge** para publicação governada de dashboards, análises, propostas comerciais e documentações.

## Resumo Executivo

O Minerva substitui o envio de \`.html\` e \`.md\` soltos no WhatsApp por entregas vivas com **Links Diretos para Seções**, **Modo Apresentação**, **Curadoria SemVer** e **Acesso por E-mail (OTP)**.

## Arquitetura & Curadoria

\`\`\`mermaid
flowchart LR
  IA["Claude / Gemini / Antigravity / ChatGPT"] -->|MCP| Draft["Rascunho v1.0.0"]
  Draft -->|Curadoria| Pub["Publicado v1.0.0"]
  Pub --> Zap["WhatsApp + Open Graph"]
  Zap --> Call["Reunião em Modo Apresentação"]
\`\`\`

## Versionamento SemVer Colaborativo

- **Owner** e **Editores** autorizados por e-mail (ex.: \`joao@parceiro.com\`) podem iterar versões (\`1.0.0 → 1.0.1 → 1.0.2\`).
- Toda nova versão entra em **Rascunho**, preservando a versão **Publicada** ativa até a aprovação.

## Próximos Passos

- [x] Testar links diretos de seção (\`#arquitetura-curadoria\`)
- [x] Pressionar \`F\` para abrir o Modo Apresentação
- [ ] Conectar o MCP no Claude Code, Gemini CLI, Antigravity ou ChatGPT
`,
  });
  console.log(`Published MD: ${md.url} (v${md.version.version}, ${md.version.sections.length} sections)`);

  // 3. Interactive HTML Dashboard with data-minerva-section (Published 1.0.0)
  const html = await api("/api/artifacts", {
    title: "Simulador de ROI Comercial",
    slug: "simulador-roi-comercial",
    projectSlug: "auronforge-demo",
    type: "html",
    accessMode: "public",
    status: "published",
    version: "1.0.0",
    labels: ["dashboard", "proposta", "interativo"],
    description: "Dashboard interativo HTML/CSS/JS com seções ancoráveis (data-minerva-section) e sandbox seguro.",
    content: `<main class="page">
  <section id="resumo-executivo" data-minerva-section="Resumo Executivo" class="card">
    <span class="pill">AuronForge · Simulador Interativo</span>
    <h1>Impacto Financeiro com IA</h1>
    <p class="sub">Use o botão <strong>Seções</strong> ou pressione <strong>F</strong> (Modo Apresentação) para navegar pelos blocos durante a reunião.</p>
  </section>

  <section id="parametros-simulacao" data-minerva-section="Parâmetros da Simulação" class="card">
    <h2>Premissas do Cliente</h2>
    <div class="grid">
      <label>Horas economizadas / semana: <strong id="hVal">10h</strong>
        <input id="hours" type="range" min="1" max="40" value="10" />
      </label>
      <label>Custo médio da hora (R$): <strong id="rVal">R$ 160</strong>
        <input id="rate" type="range" min="60" max="500" step="10" value="160" />
      </label>
      <label>Pessoas impactadas: <strong id="tVal">6</strong>
        <input id="team" type="range" min="1" max="30" value="6" />
      </label>
    </div>
  </section>

  <section id="retorno-estimado" data-minerva-section="Retorno Estimado" class="card">
    <h2>Projeção de Ganho</h2>
    <div class="result">
      <div><span>Economia mensal</span><strong id="monthly">R$ 38.400</strong></div>
      <div><span>Economia anual</span><strong id="annual">R$ 460.800</strong></div>
    </div>
  </section>
</main>`,
    css: `* { box-sizing: border-box; }
body {
  margin: 0; font-family: "Inter", "Segoe UI", system-ui, sans-serif;
  background: #f5f6f8;
  background-image: linear-gradient(to right, rgba(0, 107, 149, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 107, 149, 0.05) 1px, transparent 1px);
  background-size: 44px 44px;
  color: #101419;
  padding: 28px 16px 64px;
}
.page { max-width: 720px; margin: 0 auto; display: grid; gap: 20px; }
.card {
  background: #ffffff; border: 1px solid #d8dee6; border-radius: 14px;
  padding: 28px; box-shadow: 0 8px 24px rgba(16, 20, 25, 0.06);
}
.pill {
  display: inline-flex; align-items: center; gap: 8px;
  font-size: 12px; font-weight: 700; color: #006b95;
  background: #eaf8ff; border: 1px solid #a9e4ff; padding: 4px 12px; border-radius: 999px;
}
.pill::before { content: ""; width: 7px; height: 7px; background: #ffc400; transform: rotate(45deg); display: inline-block; }
h1, h2 { font-family: "Inter", system-ui, sans-serif; font-weight: 700; letter-spacing: -0.03em; margin: 12px 0 8px; color: #101419; }
.sub { margin: 0; color: #4b586a; font-size: 14px; line-height: 1.6; }
.grid { display: grid; gap: 16px; margin-top: 16px; }
label { display: grid; gap: 8px; font-size: 13px; color: #4b586a; }
label strong { color: #0b3a50; font-variant-numeric: tabular-nums; }
input[type=range] { accent-color: #006b95; width: 100%; }
.result { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; margin-top: 14px; }
.result > div { background: #101419; border: 1px solid #344152; border-top: 3px solid #ffc400; border-radius: 12px; padding: 18px; }
.result span { display: block; font-size: 12px; color: #8b98a8; margin-bottom: 6px; }
.result strong { font-size: 26px; color: #71d1f6; font-variant-numeric: tabular-nums; }`,
    js: `const $ = (id) => document.getElementById(id);
function calc() {
  const h = Number($("hours").value);
  const r = Number($("rate").value);
  const t = Number($("team").value);
  $("hVal").textContent = h + "h";
  $("rVal").textContent = "R$ " + r;
  $("tVal").textContent = String(t);
  const monthly = h * 4 * r * t;
  $("monthly").textContent = monthly.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  $("annual").textContent = (monthly * 12).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}
["hours", "rate", "team"].forEach((id) => $(id).addEventListener("input", calc));
calc();`,
  });
  console.log(`Published HTML: ${html.url} (v${html.version.version}, ${html.version.sections.length} sections)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
