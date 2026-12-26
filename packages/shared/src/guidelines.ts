/**
 * Official AuronForge Authoring Guidelines exposed via MCP Resources & Prompts.
 * Ensures AI-generated dashboards, analyses, proposals, and docs look great on
 * Desktop, Mobile, and Tablet and integrate natively with Minerva's Section Deep-Links
 * and Presentation Mode.
 */
export const AURONFORGE_GUIDELINES_URI = "minerva://guidelines/auronforge";

export const AURONFORGE_AUTHORING_GUIDELINES = `# AuronForge · Minerva Authoring Guidelines

Use estas convenções ao gerar artefatos (dashboards interativos, análises, propostas comerciais ou documentações) para publicação no **Minerva (Hub AuronForge)**:

## 1. Seções Ancoráveis (Obrigatório para Links Diretos e Modo Apresentação)
O Minerva extrai automaticamente as seções do artefato para permitir **Links Diretos para WhatsApp (\`/a/slug#secao\`)** e navegação no **Modo Apresentação (\`←\` / \`→\`)**.

- **Em HTML / Dashboards:** marque cada bloco principal com \`id\` único em kebab-case e o atributo \`data-minerva-section="Título da Seção"\`:
  \`\`\`html
  <section id="resumo-executivo" data-minerva-section="Resumo Executivo">
    ...
  </section>
  <section id="metricas-chave" data-minerva-section="Métricas-Chave">
    ...
  </section>
  <section id="proximos-passos" data-minerva-section="Próximos Passos">
    ...
  </section>
  \`\`\`
- **Em Markdown:** use hierarquia limpa de títulos (\`#\`, \`##\`, \`###\`) sem pular níveis. Cada título vira uma âncora clicável automaticamente.

## 2. Mobile, Tablet & Desktop First
Parceiros e clientes frequentemente abrem links recebidos no WhatsApp pelo celular:
- Inclua sempre \`<meta name="viewport" content="width=device-width, initial-scale=1.0" />\`.
- Use grids fluidos (\`grid-template-columns: repeat(auto-fit, minmax(260px, 1fr))\`) e \`overflow-x: auto\` em tabelas largas.
- Evite larguras fixas (\`width: 1200px\`) e garanta contraste legível e botões amigáveis ao toque (mínimo 40px de altura).

## 3. Identidade Visual AuronForge (Sugerida para Propostas & Dashboards)
- **Superfícies claras:** Fundo \`#FAF8F4\`, Card \`#FFFFFF\`, Borda \`#E6E0D4\`, Texto \`#1A1815\`, Texto secundário \`#625B50\`.
- **Acentos:** Âmbar AuronForge \`#B4691E\` (primário), Índigo Profundo \`#1E3A5F\` (dados/gráficos), Verde Sucesso \`#147047\`.
- **Tipografia:** Títulos com serif editorial (\`Georgia, "Iowan Old Style", serif\`), corpo limpo (\`"Segoe UI", system-ui, sans-serif\`) e números tabulares (\`font-variant-numeric: tabular-nums\`).
- **Auto-contido:** Evite depender de CDNs externos instáveis quando puder usar CSS/SVG/Canvas nativo; se precisar de gráficos leves, SVG inline ou Canvas responsivo carregam instantaneamente no celular.

## 4. Curadoria & Versionamento SemVer
- Toda publicação feita via MCP entra automaticamente como **Rascunho (draft)** para revisão/curadoria antes de ficar visível para clientes.
- Ao atualizar um artefato existente pelo mesmo \`slug\`, use \`bump: "patch"\` para ajustes/correções (\`1.0.1 → 1.0.2\`), \`bump: "minor"\` para novas seções/análises (\`1.0.2 → 1.1.0\`) ou \`bump: "major"\` para reformulações completas (\`1.1.0 → 2.0.0\`).
- Sempre preencha \`description\` (usada na prévia do WhatsApp/Open Graph) e \`changelog\` claro da versão.
`;
