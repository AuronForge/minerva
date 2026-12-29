# Modelo de Dados & Persistência — Minerva by AuronForge

O **Minerva** utiliza uma interface única `DatabaseAdapter` (`apps/web/src/lib/db/adapter.ts`) implementada com **paridade 100%** entre:
- **SQLite (`SqliteDatabaseAdapter`)** via módulo nativo `node:sqlite` (`DatabaseSync`, modo `WAL` + `foreign_keys = ON`);
- **PostgreSQL (`PostgresDatabaseAdapter`)** via `pg` (`Pool`, `JSONB` e `TIMESTAMPTZ`).

Migrações evolutivas (`quality_json`, `client_logo_url`, `brand_color`, `custom_domain`) são aplicadas de forma idempotente no `init()`.

---

## 1. Diagrama Entidade-Relacionamento (ER)

```mermaid
erDiagram
  users {
    text id PK
    text email UK
    text name
    boolean is_admin
    timestamp created_at
  }

  otp_codes {
    text id PK
    text email
    text code_hash
    timestamp expires_at
    int attempts
    timestamp consumed_at
    timestamp created_at
  }

  projects {
    text id PK
    text slug UK
    text name
    text description
    text client_name
    text client_logo_url
    text brand_color
    text custom_domain
    text owner_email
    timestamp created_at
    timestamp updated_at
  }

  project_permissions {
    text id PK
    text project_id FK
    text email_or_domain
    text role
    timestamp created_at
  }

  artifacts {
    text id PK
    text project_id FK
    text owner_email
    text slug UK
    text title
    text description
    text type
    text access_mode
    json labels_json
    text published_version
    text latest_version
    boolean allow_mcp_read
    int view_count
    timestamp created_at
    timestamp updated_at
  }

  artifact_permissions {
    text id PK
    text artifact_id FK
    text email_or_domain
    text role
    timestamp created_at
  }

  artifact_versions {
    text id PK
    text artifact_id FK
    text version
    text status
    text entry_file
    text changelog
    json sections_json
    json quality_json
    int total_bytes
    int file_count
    json files_json
    text created_by_email
    text published_by_email
    timestamp published_at
    timestamp created_at
  }

  artifact_comments {
    text id PK
    text artifact_id FK
    text version
    text section_id
    text section_title
    text author_email
    text author_name
    text body
    text status
    text resolved_by_email
    timestamp resolved_at
    timestamp created_at
  }

  artifact_analytics_events {
    text id PK
    text artifact_id FK
    text version
    text event_type
    text section_id
    text section_title
    text viewer_email
    text viewer_fingerprint
    int duration_ms
    text device_type
    timestamp created_at
  }

  projects ||--o{ project_permissions : "herda acesso"
  projects ||--o{ artifacts : "agrupa"
  artifacts ||--o{ artifact_permissions : "autoriza"
  artifacts ||--o{ artifact_versions : "versiona SemVer"
  artifacts ||--o{ artifact_comments : "recebe anotações"
  artifacts ||--o{ artifact_analytics_events : "registra leitura"
```

---

## 2. Dicionário de Tabelas

### `users`
Identidade unificada do Hub AuronForge. Alimentada por OTP, OAuth Google/Microsoft ou Hub Handoff.
- Chave natural: `email` (sempre normalizado em minúsculas).

### `otp_codes`
Códigos temporários de 6 dígitos para login sem senha.
- `code_hash`: hash `scrypt` com salt aleatório de 16 bytes (`scrypt:<salt>:<hex>`).
- Regras de segurança: validade de 10 minutos, máximo de 5 tentativas (`attempts`), invalidado após uso (`consumed_at`).

### `projects` e `project_permissions`
Coleções de entregas por cliente ou iniciativa (`/projects/<slug>`).
- Co-branding: `client_name`, `client_logo_url`, `brand_color` (hex `#RRGGBB`).
- Subdomínio dedicado: `custom_domain` (ex.: `acme.minerva.auronforge.com`).
- `project_permissions`: unicidade em `(project_id, email_or_domain)` com `role ∈ {'viewer', 'editor'}`. Permissões aqui são herdadas por todos os artefatos com `artifacts.project_id = projects.id`.

### `artifacts` e `artifact_permissions`
Entidade principal de cada entrega publicada (`/artifacts/<slug>`).
- `type ∈ {'html', 'markdown', 'mermaid', 'data'}`.
- `access_mode ∈ {'public', 'unlisted', 'restricted'}`.
- Ponteiros SemVer:
  - `latest_version`: maior versão existente (pode ser `draft`).
  - `published_version`: versão oficial visível a `viewer` (`NULL` enquanto nenhuma versão foi aprovada).
- `allow_mcp_read`: booleano opt-in (padrão `false`) que governa `minerva_read_artifact_content` e `minerva_list_comments`.

### `artifact_versions`
Snapshots imutáveis versionados por `(artifact_id, version)` em SemVer (`MAJOR.MINOR.PATCH`).
- `status ∈ {'draft', 'published'}`.
- `sections_json`: lista ordenada de `{ id, title, level }` extraída na publicação.
- `quality_json`: relatório do Quality Gate `{ score, status, checks[] }`.
- `files_json`: manifesto dos arquivos armazenados `{ path, mimeType, sizeBytes, sha256 }`.

### `artifact_comments`
Anotações e pautas de reunião vinculadas a um artefato, versão e opcionalmente seção (`section_id`).
- `status ∈ {'open', 'resolved'}` com auditoria (`resolved_by_email`, `resolved_at`).

### `artifact_analytics_events`
Telemetria granular de leitura pré-reunião.
- `event_type ∈ {'view', 'section_view', 'presentation_start', 'pdf_export'}`.
- `device_type ∈ {'desktop', 'tablet', 'mobile'}`.
- `viewer_email` preenchido quando autenticado; `viewer_fingerprint` usado para deduplicação de leitores únicos em links abertos.

---

## 3. Layout de Armazenamento de Bundles (Local FS & S3/R2)

Os arquivos binários/textuais dos artefatos ficam desacoplados do banco relacional (que guarda apenas o manifesto `files_json`):

- **Local Filesystem (`MINERVA_STORAGE_DRIVER=local`):**
  ```text
  <MINERVA_DATA_DIR>/
  ├── minerva.db
  └── artifacts/
      └── <artifact_id>/
          ├── v1.0.0/
          │   ├── index.html
          │   └── assets/chart.js
          └── v1.0.1/
              └── index.html
  ```
- **Object Storage S3 / Cloudflare R2 (`MINERVA_STORAGE_DRIVER=s3`):**
  ```text
  s3://<MINERVA_S3_BUCKET>/<MINERVA_S3_PREFIX>/<artifact_id>/v<semver>/<relative_path>
  ```
- **Proteção de Paths:** todo caminho passa por `sanitizeArtifactPath` (bloqueio de `..`, caminhos absolutos, backslashes e caracteres de controle) antes de ser gravado ou lido.
