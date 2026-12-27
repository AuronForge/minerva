# ADR-001: Isolamento de Artefatos HTML/CSS/JS em Origem Opaca com Tokens Assinados no Path

- **Status:** Aceito
- **Fase:** MVP (mantido em V1 e V2)
- **Componentes afetados:** `apps/web/src/components/ArtifactViewerClient.tsx`, `apps/web/src/app/api/raw/[slug]/[[...path]]/route.ts`, `apps/web/src/lib/sections.ts`, `apps/web/src/lib/auth.ts`

## Contexto

O Minerva precisa renderizar dashboards e páginas **HTML/CSS/JS multi-arquivo gerados por IA** (incluindo scripts interativos, gráficos, CSS local e carregamento `fetch('./dados.json')`), ao mesmo tempo em que protege sessões de clientes, API Keys e rotas administrativas no mesmo servidor Next.js.

Se um artefato HTML rodar com a mesma origem (*same-origin*) do Minerva, qualquer JavaScript malicioso ou acidental gerado por IA poderia:
- Fazer requisições autenticadas em nome do usuário para `/api/artifacts`, `/api/projects` ou `/api/hub/handoff`;
- Ler `localStorage` ou manipular o DOM da aplicação hospedeira.

Ao mesmo tempo, em artefatos **restritos** (`accessMode = "restricted"`), subrecursos relativos (`./styles.css`, `./app.js`, `./logo.png`) falhariam se dependessem de cookies — pois iframes de origem opaca não enviam cookies de sessão.

## Alternativas Consideradas

1. **`iframe` com `allow-same-origin`:** descartada por permitir escape de sandbox e requisições autenticadas ao backend do Minerva.
2. **Domínio separado obrigatório para assets (ex.: `*.usercontent.com`):** excelente em nuvem, porém quebra a experiência *zero-config* em `localhost:3000` e em deploys internos sem DNS wildcard.
3. **Origem opaca (`sandbox` sem `allow-same-origin` + `CSP: sandbox`) com token HMAC de curta duração no path (`/api/raw/<slug>/t/<token>/<arquivo>`):** escolhida.

## Decisão

1. Todo artefato HTML é renderizado em `<iframe>` com `sandbox="allow-scripts allow-forms allow-popups allow-modals allow-downloads"` (**sem `allow-same-origin`**).
2. A rota `/api/raw/...` adiciona o header HTTP `Content-Security-Policy: sandbox allow-scripts allow-forms allow-popups allow-modals allow-downloads`, garantindo isolamento mesmo se o usuário abrir a URL raw diretamente em nova aba.
3. O servidor emite um token HMAC-SHA256 válido por 4 horas vinculado a `(slug, version)` e o posiciona como prefixo de path (`/api/raw/<slug>/t/<token>/index.html`). Assim, o navegador resolve automaticamente `./styles.css` para `/api/raw/<slug>/t/<token>/styles.css` **sem enviar cookies**.
4. A comunicação entre o viewer e o iframe (Links Diretos para Seções `#secao`, Modo Apresentação, Analytics de seção ativa e Exportação PDF) ocorre exclusivamente via ponte `postMessage` injetada no documento de entrada (`minerva:scrollTo`, `minerva:activeSection`, `minerva:print`).

## Consequências

- **Positivas:** isolamento real contra XSS/CSRF já em `localhost:3000`; bundles multi-arquivo funcionam em artefatos restritos sem cookies; links de seção e PDF funcionam dentro de dashboards HTML.
- **Negativas / Trade-offs:** artefatos HTML em origem opaca não podem usar `window.localStorage` dentro do iframe; URLs raw expiram após 4h (o recarregamento do viewer renova o token automaticamente).
