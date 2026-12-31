# Guia de Deploy & Operação em Produção — Minerva by AuronForge

Este guia cobre passo a passo como colocar o **Minerva** em produção com **HTTPS**, **e-mails reais de OTP**, **PostgreSQL**, **Login Social (Google/Microsoft)**, **Object Storage S3/R2** e **Subdomínios customizados**.

---

## 1. Resumo: Onde ficam as variáveis de ambiente?

| Modo de Execução | Arquivo lido | Observação |
| :--- | :--- | :--- |
| **Local (`npm run dev` / `npm run start`)** | **`apps/web/.env.local`** | O Next.js roda dentro de `apps/web/`, por isso lê `.env.local` lá dentro. |
| **Docker Compose (`docker compose up`)** | **`.env` na raiz do repositório** | O `docker-compose.yml` injeta as variáveis do `.env` da raiz no container. |

---

## 2. Deploy Completo em VPS (Ubuntu + Docker + Caddy HTTPS)

Este é o caminho mais rápido e econômico para colocar o Minerva no ar em ~10 minutos (funciona em Hetzner, DigitalOcean, AWS Lightsail, Oracle Cloud, etc.):

### Passo 1 — Clonar e gerar segredos fortes
```bash
git clone https://github.com/AuronForge/minerva.git
cd minerva
cp .env.example .env

# Gere duas chaves aleatórias seguras:
openssl rand -hex 32   # use em MINERVA_API_KEY
openssl rand -hex 32   # use em MINERVA_SESSION_SECRET
```

### Passo 2 — Editar `.env` na raiz (configuração mínima de produção)
```env
PORT=4302
MINERVA_BASE_URL=https://minerva.seudominio.com
MINERVA_ADMIN_EMAIL=voce@seudominio.com
MINERVA_API_KEY=<cole-a-chave-aleatoria-1>
MINERVA_SESSION_SECRET=<cole-a-chave-aleatoria-2>
MINERVA_DEV_OTP_PREVIEW=false

# E-mail real para códigos OTP e notificações (veja seção 3):
RESEND_API_KEY=re_xxxxxxxxxxxxx
MINERVA_EMAIL_FROM="Minerva · AuronForge <no-reply@seudominio.com>"

# Opcional: descomente para usar PostgreSQL 16 em vez de SQLite:
DATABASE_URL=postgresql://minerva:minerva@postgres:5432/minerva
```

### Passo 3 — Subir com Docker Compose
```bash
# Com SQLite (1 container, backup = copiar volume /data):
docker compose up -d --build

# OU com PostgreSQL 16 (recomendado para produção/equipe):
docker compose --profile postgres up -d --build
```

Verifique os logs e o healthcheck:
```bash
docker compose ps
curl http://127.0.0.1:4302/api/health
```

### Passo 4 — Publicar com HTTPS automático (Caddy)
Aponte o DNS `A` de `minerva.seudominio.com` para o IP da VPS e configure um `Caddyfile`:

```caddy
minerva.seudominio.com {
    reverse_proxy 127.0.0.1:4302
}
```

O Caddy emite e renova o certificado SSL/TLS automaticamente (encaminhando `X-Forwarded-Proto` e `X-Forwarded-Host`).

> **Usando Nginx?** Lembre-se de incluir `proxy_set_header Host $host;`, `proxy_set_header X-Forwarded-Proto $scheme;`, `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` e `client_max_body_size 30m;` (para uploads de pacotes `.zip`/pastas).

---

## 3. Configurar E-mail Real para OTP & Notificações (Resend)

Sem `RESEND_API_KEY`, os códigos OTP são impressos apenas no console do servidor. Para enviar e-mails reais a clientes:

1. Crie uma conta em [resend.com](https://resend.com) e verifique seu domínio (registros DNS SPF/DKIM).
2. Crie uma API Key em **API Keys** (`re_...`).
3. Preencha no `.env`:
   ```env
   RESEND_API_KEY=re_xxxxxxxxxxxxxxxxx
   MINERVA_EMAIL_FROM="Minerva · AuronForge <no-reply@seudominio.com>"
   MINERVA_DEV_OTP_PREVIEW=false
   ```
4. Reinicie o container (`docker compose up -d`). O rate limiter integrado protege `/api/auth/otp/request` automaticamente (máx. 8 req/10 min por e-mail e 60 req/10 min por IP).

---

## 4. Configurar Login Social (Google e Microsoft OAuth 2.0)

Os botões aparecem automaticamente na tela de login assim que as variáveis estiverem configuradas (mantendo o OTP como fallback universal):

### Google Cloud Console
1. Em *APIs & Services → Credentials → Create OAuth client ID (Web application)*:
2. **Authorized redirect URI:** `https://minerva.seudominio.com/api/auth/oauth/google/callback`
3. Adicione ao `.env`:
   ```env
   GOOGLE_CLIENT_ID=...apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=...
   ```

### Microsoft Entra ID (Azure App Registration)
1. Em *App registrations → New registration* (Web):
2. **Redirect URI:** `https://minerva.seudominio.com/api/auth/oauth/microsoft/callback`
3. Crie um *Client Secret* e adicione ao `.env`:
   ```env
   MICROSOFT_CLIENT_ID=...
   MICROSOFT_CLIENT_SECRET=...
   MICROSOFT_TENANT_ID=common
   ```

---

## 5. Escala: Object Storage S3/R2, Subdomínios & Hub SSO

### Object Storage (Cloudflare R2, AWS S3 ou MinIO)
Permite rodar múltiplas réplicas stateless sem depender de disco local (assinador AWS Signature V4 nativo, sem SDK pesado):
```env
MINERVA_STORAGE_DRIVER=s3
MINERVA_S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
MINERVA_S3_BUCKET=minerva-bundles
MINERVA_S3_REGION=auto
MINERVA_S3_ACCESS_KEY_ID=...
MINERVA_S3_SECRET_ACCESS_KEY=...
MINERVA_S3_PREFIX=minerva/artifacts
MINERVA_S3_FORCE_PATH_STYLE=true
```
*(Para AWS S3 padrão, omita `MINERVA_S3_ENDPOINT`, defina a região real ex.: `us-east-1` e `MINERVA_S3_FORCE_PATH_STYLE=false`.)*

### Subdomínios Customizados (`<projeto>.minerva.seudominio.com`)
1. Crie um registro DNS wildcard `*.minerva.seudominio.com` apontando para seu proxy HTTPS.
2. Configure no `.env`:
   ```env
   MINERVA_BASE_DOMAIN=minerva.seudominio.com
   MINERVA_ENABLE_SUBDOMAINS=true
   ```
3. Automaticamente:
   - `acme.minerva.seudominio.com/` abre o Portal do Projeto `acme` (`/projects/acme`);
   - `acme.minerva.seudominio.com/proposta-q4` abre o artefato `/artifacts/proposta-q4`;
   - `proposta-q4.a.minerva.seudominio.com/` abre o artefato isolado.

### SSO Unificado do Hub AuronForge
```env
MINERVA_COOKIE_DOMAIN=.auronforge.com
AURONFORGE_HUB_SSO_SECRET=<segredo-compartilhado-entre-modulos>
AURONFORGE_HUB_URL=https://hub.auronforge.com
```

---

## 6. Backup & Atualização

### Backup
- **Com SQLite + Storage Local:** faça snapshot do volume `minerva_data` (`/data/minerva.db` + `/data/artifacts/`).
- **Com PostgreSQL:**
  ```bash
  docker compose exec postgres pg_dump -U minerva minerva > backup-minerva-$(date +%F).sql
  ```

### Atualizando para uma nova versão
```bash
git pull origin main
docker compose up -d --build
```
*(Migrações de banco SQLite e PostgreSQL são aplicadas automaticamente e de forma idempotente no boot.)*

---

## 7. Referência Rápida de Variáveis (`.env`)

| Variável | Obrigatória em Prod? | Padrão |
| :--- | :---: | :--- |
| `MINERVA_BASE_URL` | **Sim** | `http://localhost:4302` |
| `MINERVA_ADMIN_EMAIL` | **Sim** | `admin@auronforge.local` |
| `MINERVA_API_KEY` | **Sim** | `minerva-dev-key-local` |
| `MINERVA_SESSION_SECRET` | **Sim** | *(derivado da API Key)* |
| `MINERVA_DEV_OTP_PREVIEW` | Recomendado `false` | `true` em dev / `false` no Docker |
| `RESEND_API_KEY` / `MINERVA_EMAIL_FROM` | Para OTP real | *(log no console)* |
| `DATABASE_URL` | Opcional | *(SQLite em `MINERVA_DATA_DIR`)* |
| `MINERVA_MAX_BUNDLE_BYTES` / `MINERVA_MAX_FILE_BYTES` | Opcional | `25 MB` / `10 MB` |

---

## 8. Troubleshooting de Instalação & Deploy

| Problema | Causa | Solução |
| :--- | :--- | :--- |
| **Variáveis do `.env` ignoradas no `npm run dev`** | Em modo local, o Next.js lê `apps/web/.env.local`, não o `.env` da raiz. | Copie para `apps/web/.env.local` e reinicie `npm run dev`. |
| **Erro `Cannot find module 'node:sqlite'`** | Versão do Node.js inferior à 22. | Instale Node.js **22 LTS** ou superior (`node -v`). |
| **Erro `500` no `npm run dev` após rodar `npm run build`** | O build sobrescreveu `.next` enquanto `next dev` estava ativo. | Pare `next dev`, apague `apps/web/.next` e rode `npm run dev` novamente. |
| **Cookies de login não persistem em produção** | `MINERVA_BASE_URL` está com `https://`, mas o acesso foi via HTTP puro (sem SSL). | Acesse sempre via `https://` ou ajuste `MINERVA_BASE_URL` para refletir o protocolo real. |
| **Upload de pasta/ZIP falha com `413` no Nginx** | Limite padrão de 1 MB do Nginx. | Configure `client_max_body_size 30m;` no bloco `server` do Nginx. |
| **Miniatura no WhatsApp não aparece** | Servidor rodando em `localhost` ou HTTP sem SSL. | WhatsApp exige URL pública **HTTPS**; confirme abrindo `https://seu-dominio/api/og` (deve retornar imagem PNG 1200×630). |
