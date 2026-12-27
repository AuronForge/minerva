# Guia de Deploy & Operação — Minerva by AuronForge

Este guia detalha como executar o **Minerva** em desenvolvimento local, VPS/Docker ou infraestrutura cloud escalável (PostgreSQL + S3/R2 + Subdomínios + OAuth + Hub SSO).

---

## 1. Variáveis de Ambiente

Baseie-se no arquivo [`.env.example`](../../.env.example). Nenhuma integração externa é obrigatória para rodar localmente.

### Núcleo & Segurança
| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `PORT` | `3000` | Porta HTTP do servidor Next.js. |
| `MINERVA_BASE_URL` | `http://localhost:3000` | URL pública canônica usada em links, Open Graph, e-mails e callbacks OAuth. |
| `MINERVA_ADMIN_EMAIL` | `admin@auronforge.local` | E-mail do Owner principal (associado às chamadas via `MINERVA_API_KEY`). |
| `MINERVA_API_KEY` | `minerva-dev-key-local` | Chave secreta usada por MCP Remoto, MCP Local e APIs administrativas. **Troque em produção.** |
| `MINERVA_SESSION_SECRET` | *(derivado da API Key)* | Segredo HMAC-SHA256 para assinar cookies de sessão e tokens `/api/raw`. **Defina valor aleatório forte em produção.** |
| `MINERVA_MAX_BUNDLE_BYTES` | `26214400` (25 MB) | Tamanho máximo total por versão de artefato. |
| `MINERVA_MAX_FILE_BYTES` | `10485760` (10 MB) | Tamanho máximo por arquivo individual. |

### Banco de Dados
| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `MINERVA_DATA_DIR` | `../../data` | Diretório local para `minerva.db` (SQLite WAL) e bundles locais. |
| `DATABASE_URL` | *(vazio → SQLite)* | Connection string PostgreSQL (`postgresql://user:pass@host:5432/minerva`). Quando preenchida, ativa automaticamente o `PostgresDatabaseAdapter` com migrações idempotentes na inicialização. |

### E-mail (OTP & Notificações)
| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `RESEND_API_KEY` | *(vazio → log console)* | Chave API do [Resend](https://resend.com) para envio real de códigos OTP, convites de permissão e avisos de publicação. |
| `MINERVA_EMAIL_FROM` | `Minerva · AuronForge <no-reply@auronforge.local>` | Remetente verificado no Resend. |
| `MINERVA_DEV_OTP_PREVIEW` | `true` fora de `production` | Exibe o código OTP de 6 dígitos na UI em ambiente local. **Mantenha `false` em produção.** |

### Login Social OAuth 2.0 (Google & Microsoft)
| Variável | Descrição |
| :--- | :--- |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Credenciais OAuth 2.0 Google. Callback: `${MINERVA_BASE_URL}/api/auth/oauth/google/callback`. |
| `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` | Credenciais Azure App Registration. Callback: `${MINERVA_BASE_URL}/api/auth/oauth/microsoft/callback`. |
| `MICROSOFT_TENANT_ID` | Padrão `common` (ou ID do tenant corporativo específico). |

### Hub AuronForge SSO Unificado (V2)
| Variável | Descrição |
| :--- | :--- |
| `MINERVA_COOKIE_DOMAIN` | Domínio pai compartilhado (ex.: `.auronforge.com`) para que o cookie `minerva_session` funcione entre módulos do Hub. |
| `AURONFORGE_HUB_SSO_SECRET` | Segredo HMAC compartilhado entre os módulos do Hub para emitir/validar tokens `hub.<signed>` em `/api/hub/handoff`. |
| `AURONFORGE_HUB_URL` | URL do portal principal do Hub AuronForge (exibida no Hub Switcher). |
| `AURONFORGE_HUB_MODULES` | JSON opcional listando módulos adicionais exibidos no Hub Switcher do Navbar. |

### Subdomínios Customizados & Object Storage S3/R2 (V2)
| Variável | Descrição |
| :--- | :--- |
| `MINERVA_BASE_DOMAIN` | Domínio base para wildcard subdomains (ex.: `minerva.auronforge.com`). Habilita `<projeto>.<base>` e `<artefato>.a.<base>`. |
| `MINERVA_ENABLE_SUBDOMAINS` | `true` para ativar explicitamente a exibição de URLs dedicadas. |
| `MINERVA_STORAGE_DRIVER` | `local` *(padrão)* ou `s3` (compatível com **AWS S3, Cloudflare R2, MinIO e DigitalOcean Spaces**). |
| `MINERVA_S3_ENDPOINT` | Endpoint S3/R2 (ex.: `https://<account>.r2.cloudflarestorage.com`). |
| `MINERVA_S3_BUCKET` | Nome do bucket para bundles versionados. |
| `MINERVA_S3_REGION` | Região (ex.: `auto` para Cloudflare R2, `us-east-1` para AWS). |
| `MINERVA_S3_ACCESS_KEY_ID` / `MINERVA_S3_SECRET_ACCESS_KEY` | Credenciais usadas pelo assinador AWS Signature V4 nativo. |
| `MINERVA_S3_PREFIX` | Prefixo de chaves no bucket (padrão `minerva/artifacts`). |
| `MINERVA_S3_FORCE_PATH_STYLE` | `true` por padrão (recomendado para R2/MinIO; defina `false` para virtual-hosted AWS S3). |

---

## 2. Deploy com Docker Compose

O repositório inclui [`Dockerfile`](../../Dockerfile) (multi-stage Node 22 Alpine com Next.js standalone) e [`docker-compose.yml`](../../docker-compose.yml).

### Modo Enxuto (SQLite + Volume Local)
```bash
cp .env.example .env
# Edite MINERVA_BASE_URL, MINERVA_API_KEY e MINERVA_SESSION_SECRET no .env
docker compose up -d --build
```

### Modo Produção (PostgreSQL 16 + S3/R2)
1. Configure `DATABASE_URL=postgresql://minerva:minerva@postgres:5432/minerva` e as variáveis `MINERVA_STORAGE_DRIVER=s3` no `.env`.
2. Suba com o profile `postgres`:
```bash
docker compose --profile postgres up -d --build
```

### Health Check & Discovery
- **Liveness:** `GET /api/health` → retorna status `ok`, banco ativo (`sqlite` ou `postgres`) e timestamp.
- **Hub Manifest:** `GET /api/hub/manifest` → retorna versão, capacidades ativas (storage driver, subdomínios, provedores OAuth, quantidade de templates).

---

## 3. Checklist de Produção

- [ ] Definir `MINERVA_API_KEY` e `MINERVA_SESSION_SECRET` com segredos aleatórios (≥ 32 bytes).
- [ ] Garantir `MINERVA_DEV_OTP_PREVIEW=false` e `MINERVA_BASE_URL=https://...` (ativa automaticamente `Secure` nos cookies).
- [ ] Configurar `RESEND_API_KEY` + domínio verificado para entrega confiável de códigos OTP e convites.
- [ ] Apontar proxy reverso (Caddy, Nginx, Traefik ou Cloudflare) com HTTPS e encaminhar headers `X-Forwarded-Proto` e `X-Forwarded-Host`.
- [ ] Para subdomínios wildcard, criar registro DNS `*.minerva.auronforge.com` apontando para o proxy reverso e definir `MINERVA_BASE_DOMAIN=minerva.auronforge.com`.
- [ ] Para ambientes com múltiplas réplicas, habilitar `DATABASE_URL` (PostgreSQL) e `MINERVA_STORAGE_DRIVER=s3` (R2/S3).
