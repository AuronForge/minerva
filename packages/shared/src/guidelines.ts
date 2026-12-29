/**
 * Official Minerva by AuronForge Authoring Guidelines (Direction A — Prisma Editorial Tech)
 * exposed via MCP Resources & Prompts.
 */
export const AURONFORGE_GUIDELINES_URI = "minerva://guidelines/auronforge";

export const AURONFORGE_AUTHORING_GUIDELINES = `# Minerva by AuronForge · Authoring Guidelines (Prisma Editorial Tech)

Use estas convenções ao gerar artefatos (dashboards interativos, análises, propostas comerciais ou documentações) para publicação no **Minerva by AuronForge**:

## 1. Seções Ancoráveis (Obrigatório para Links Diretos e Modo Apresentação)
O Minerva extrai automaticamente as seções do artefato para permitir **Links Diretos para WhatsApp (\`/artifacts/<uuid>#secao\`)** e navegação no **Modo Apresentação (\`←\` / \`→\`)**.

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

## 3. Identidade Visual Oficial · Prisma Editorial Tech (AuronForge DNA)
- **Light Mode (padrão para propostas e leitura executiva):**
  - Fundo: \`#F5F6F8\` (\`--paper\`) · Card: \`#FFFFFF\` · Elevado: \`#EBEEF3\` · Borda: \`#D8DEE6\`
  - Texto principal: \`#101419\` (\`--ink\`) · Secundário: \`#4B586A\` · Muted: \`#647286\`
  - Ação / Primário: Petrol \`#006B95\` (hover \`#075675\`), soft \`#EAF8FF\`
- **Dark Mode (dashboards analíticos e apresentação):**
  - Fundo: \`#101419\` · Card: \`#171E26\` · Elevado: \`#202C3B\` · Borda: \`#344152\`
  - Texto principal: \`#F5F6F8\` · Secundário: \`#B8C2CE\`
  - Acento: Cyan \`#71D1F6\` / \`#00A6E2\`
- **Semântica & Destaque Institucional:**
  - Destaque AuronForge Gold: \`#FFC400\` (use com parcimônia como ponto focal / selo)
  - Publicado / Sucesso: \`#10B981\` · Rascunho / Alerta: \`#F59E0B\` · Perigo: \`#EF4444\`
- **Tipografia:** \`Inter, system-ui, sans-serif\` com títulos bold de tracking apertado (\`-0.03em\` / \`-0.045em\`) + \`JetBrains Mono\` para códigos/versões e \`font-variant-numeric: tabular-nums\` em números.
- **Auto-contido:** prefira CSS/SVG/Canvas nativo sem depender de CDNs externos instáveis.

## 4. Curadoria & Versionamento SemVer
- Toda publicação feita via MCP entra automaticamente como **Rascunho (draft)** para revisão/curadoria antes de ficar visível para clientes.
- Ao atualizar um artefato existente pelo mesmo \`slug\`, use \`bump: "patch"\` para ajustes/correções (\`1.0.1 → 1.0.2\`), \`bump: "minor"\` para novas seções/análises (\`1.0.2 → 1.1.0\`) ou \`bump: "major"\` para reformulações completas (\`1.1.0 → 2.0.0\`).
- Sempre preencha \`description\` (usada na prévia do WhatsApp/Open Graph) e \`changelog\` claro da versão.
`;
