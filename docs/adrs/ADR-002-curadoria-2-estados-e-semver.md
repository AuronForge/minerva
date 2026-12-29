# ADR-002: Curadoria em 2 Estados (`Rascunho` → `Publicado`), Versionamento SemVer Imutável e Quality Gate

- **Status:** Aceito
- **Fase:** MVP (estendido em V1 com Diff SemVer e Quality Gate)
- **Componentes afetados:** `packages/shared/src/semver.ts`, `apps/web/src/lib/artifacts.ts`, `apps/web/src/lib/quality.ts`, `apps/web/src/lib/diff.ts`

## Contexto

Durante o Discovery, identificamos dois riscos opostos:
1. **Excesso de burocracia:** fluxos editoriais pesados (*Rascunho → Em Revisão → Aprovado → Publicado → Arquivado*) atrasam entregas rápidas entre criador, IA e cliente.
2. **Falta de proteção:** permitir que uma publicação de IA ou edição colaborativa sobrescreva diretamente o link enviado ao cliente causa quebra de confiança em reuniões.

Além disso, colaboradores convidados como **Editores** (ex.: `joao@parceiro.com`) precisam evoluir versões de forma previsível (`1.0.1` → `1.0.2`).

## Alternativas Consideradas

1. **Publicação direta com sobrescrita ("último que salva vence"):** descartada — destrói histórico e expõe erros de IA direto ao cliente.
2. **Workflow corporativo de 4+ estados com filas de aprovação e expiração de links:** descartada explicitamente no Discovery por adicionar atrito desnecessário.
3. **Modelo de 2 estados (`draft` → `published`) + snapshots SemVer imutáveis + Quality Gate automático:** escolhida.

## Decisão

1. Existem apenas dois estados por versão: **`draft` (Rascunho)** e **`published` (Publicado)**.
2. Cada artefato mantém dois ponteiros independentes: `latest_version` e `published_version`. Leitores (`viewer`) visualizam sempre `published_version` até que uma nova versão em `draft` seja promovida.
3. Toda publicação via **MCP**, via **Template** ou feita por um **Editor** nasce obrigatoriamente em `draft`.
4. Apenas o **criador da versão** ou o **Owner** pode promover `draft → published`.
5. Toda versão segue **SemVer (`MAJOR.MINOR.PATCH`)** imutável, preservando histórico consultável em `/artifacts/<slug>?v=X.Y.Z` e comparável no modal **Diff SemVer**.
6. Antes da aprovação, o **Quality Gate** calcula automaticamente um score `0–100` (segredos vazados, viewport mobile, seções ancoráveis, referências quebradas e peso do bundle) e persiste o resultado em `quality_json`.

## Consequências

- **Positivas:** zero risco de quebrar um link já enviado no WhatsApp; governança leve em 1 clique; rastreabilidade completa de quem criou e quem publicou cada versão.
- **Negativas / Trade-offs:** cada nova alteração gera um snapshot completo dos arquivos daquela versão no storage (mitigado por limites configuráveis e pelo suporte a S3/R2 na V2).
