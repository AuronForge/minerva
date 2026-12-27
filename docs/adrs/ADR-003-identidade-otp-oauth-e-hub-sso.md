# ADR-003: Identidade Progressiva — OTP 6 Dígitos, OAuth Google/Microsoft e SSO do Hub AuronForge

- **Status:** Aceito
- **Fase:** MVP (OTP) → V1 (OAuth) → V2 (Hub SSO)
- **Componentes afetados:** `apps/web/src/lib/auth.ts`, `apps/web/src/lib/otp.ts`, `apps/web/src/lib/oauth.ts`, `apps/web/src/lib/hub.ts`, `apps/web/src/app/api/hub/*`

## Contexto

O Minerva precisa atender desde um cliente externo abrindo uma proposta comercial no celular via WhatsApp até equipes corporativas e futuros módulos do **Hub de Ferramentas de IA da AuronForge**. Exigir cadastro com senha criaria alta rejeição; por outro lado, depender apenas de um provedor OAuth específico bloquearia clientes com e-mails de domínios próprios.

## Alternativas Consideradas

1. **E-mail + Senha tradicional:** descartada — alta fricção mobile e responsabilidade desnecessária de gestão/recuperação de senhas.
2. **Apenas OAuth (Google/Microsoft):** descartada como método único por excluir clientes com provedores alternativos.
3. **E-mail como identidade canônica com OTP sem senha como base universal + OAuth Google/Microsoft opcional + camada de Hub SSO:** escolhida.

## Decisão

1. **Identidade canônica por e-mail normalizado (`users.email`):** todos os métodos de autenticação convergem para o mesmo registro de usuário e o mesmo cookie `HttpOnly` `minerva_session` assinado via HMAC-SHA256 (14 dias).
2. **Base universal (OTP 6 dígitos):** hash `scrypt` com salt aleatório, expiração de 10 minutos, limite de 5 tentativas e uso único. Em desenvolvimento local sem Resend, exibe o código no log e preview dev.
3. **Login Social OAuth 2.0 (V1):** Google e Microsoft ativados dinamicamente via variáveis de ambiente, com proteção anti-CSRF `state` em cookie `HttpOnly` e OTP mantido como fallback universal.
4. **SSO Unificado do Hub AuronForge (V2):**
   - Suporte a cookie compartilhado entre subdomínios (`MINERVA_COOKIE_DOMAIN=.auronforge.com`);
   - Protocolo de handoff cross-module (`/api/hub/handoff` e `/api/hub/identity`) usando tokens curtos `hub.<hmac>` (5 min) assinados com `AURONFORGE_HUB_SSO_SECRET`;
   - Manifesto de auto-descoberta em `/api/hub/manifest`.

## Consequências

- **Positivas:** acesso sem senha no WhatsApp/mobile para qualquer e-mail; experiência corporativa 1-clique com Google/Microsoft; pronto para plugar futuros módulos do Hub AuronForge sem refatorar a camada de usuários.
- **Negativas / Trade-offs:** entrega de OTP em produção depende de provedor SMTP/Resend bem configurado (SPF/DKIM) para evitar caixa de spam.
