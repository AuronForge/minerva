import { ImageResponse } from "next/og";
import { getArtifactRecord } from "@/lib/artifacts";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

function truncate(str: string, max: number): string {
  return str.length > max ? `${str.slice(0, max - 1)}…` : str;
}

/**
 * Generates an official Prisma Editorial Tech Open Graph PNG card (1200x630)
 * compatible with WhatsApp (iOS/Android), LinkedIn, Slack, and Microsoft Teams.
 * Never leaks confidential details of restricted artifacts.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const idOrSlug = url.searchParams.get("id") || url.searchParams.get("slug");
  const record = idOrSlug ? await getArtifactRecord(idOrSlug) : null;

  let projectClientName: string | null = null;
  let accentColor = "#00A6E2";
  if (record && record.accessMode !== "restricted" && record.projectId) {
    try {
      const db = await getDb();
      const proj = await db.getProjectById(record.projectId);
      if (proj) {
        projectClientName = proj.clientName || proj.name;
        if (proj.brandColor && /^#[0-9a-fA-F]{6}$/.test(proj.brandColor)) {
          accentColor = proj.brandColor;
        }
      }
    } catch {
      // ignore co-branding lookup errors
    }
  }

  const isRestricted = record?.accessMode === "restricted";
  const title = record
    ? isRestricted
      ? "Artefato Restrito · Acesso Autorizado"
      : truncate(record.title, 62)
    : "Minerva · Hub de Artefatos de IA";

  const subtitle = record
    ? isRestricted
      ? "Faça login com seu e-mail autorizado via código OTP de 6 dígitos ou SSO para visualizar este material."
      : truncate(
          record.description ||
            `Artefato ${
              record.type === "html"
                ? "Interativo HTML/JS"
                : record.type === "mermaid"
                  ? "Diagrama Mermaid"
                  : record.type === "data"
                    ? "Tabela de Dados"
                    : "Editorial Markdown"
            } · v${record.publishedVersion || record.latestVersion}`,
          120
        )
    : "Dashboards interativos, análises, propostas comerciais e documentações prontas para reunião.";

  const badge = record
    ? isRestricted
      ? "ACESSO RESTRITO POR E-MAIL"
      : record.type === "html"
        ? `HTML / INTERATIVO · v${record.publishedVersion || record.latestVersion}`
        : record.type === "mermaid"
          ? `DIAGRAMA MERMAID · v${record.publishedVersion || record.latestVersion}`
          : record.type === "data"
            ? `DADOS / TABELA · v${record.publishedVersion || record.latestVersion}`
            : `MARKDOWN / DOCS · v${record.publishedVersion || record.latestVersion}`
    : "MINERVA BY AURONFORGE";

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#101419",
          backgroundImage:
            "radial-gradient(circle at 85% 15%, rgba(0, 166, 226, 0.22), rgba(16, 20, 25, 0) 55%)",
          padding: "44px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#171E26",
            border: "2px solid #344152",
            borderTop: `6px solid ${accentColor}`,
            borderRadius: "20px",
            padding: "44px 52px",
          }}
        >
          {/* Header: Brand + Optional Co-branding */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
              <svg width="56" height="56" viewBox="0 0 128 128" fill="none">
                <path d="M 16 18 L 44 38 L 44 55 L 16 35 Z" fill="#0F4C68" />
                <path d="M 44 38 L 60 49 L 44 60 Z" fill="#0B3A50" />
                <path d="M 16 43 L 44 63 L 44 80 L 16 60 Z" fill="#00A6E2" />
                <path d="M 44 69 L 60 85 L 60 109 L 44 93 Z" fill="#71D1F6" />
                <path d="M 22 72 L 40 85 L 40 101 L 22 88 Z" fill="#0F4C68" />
                <path d="M 112 18 L 84 38 L 84 55 L 112 35 Z" fill="#0F4C68" />
                <path d="M 84 38 L 68 49 L 84 60 Z" fill="#0B3A50" />
                <path d="M 112 43 L 84 63 L 84 80 L 112 60 Z" fill="#00A6E2" />
                <path d="M 84 69 L 68 85 L 68 109 L 84 93 Z" fill="#71D1F6" />
                <path d="M 106 72 L 88 85 L 88 101 L 106 88 Z" fill="#0F4C68" />
                <path d="M 64 53 L 77 66 L 64 79 L 51 66 Z" fill="#FFC400" />
              </svg>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span
                  style={{
                    fontSize: "30px",
                    fontWeight: 700,
                    color: "#F5F6F8",
                    letterSpacing: "-0.8px",
                    lineHeight: 1.1,
                  }}
                >
                  Minerva
                </span>
                <span style={{ fontSize: "15px", color: "#8B98A8", marginTop: "2px" }}>
                  by AuronForge
                </span>
              </div>
            </div>

            {projectClientName && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "8px 18px",
                  borderRadius: "999px",
                  backgroundColor: "rgba(255, 255, 255, 0.06)",
                  border: "1px solid #344152",
                  color: "#E2E8F0",
                  fontSize: "16px",
                  fontWeight: 600,
                }}
              >
                {truncate(projectClientName, 28)}
              </div>
            )}
          </div>

          {/* Center: Badge + Title + Subtitle */}
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div style={{ display: "flex" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  padding: "8px 18px",
                  borderRadius: "999px",
                  backgroundColor: "rgba(0, 166, 226, 0.15)",
                  border: "1px solid rgba(113, 209, 246, 0.35)",
                  color: "#71D1F6",
                  fontSize: "15px",
                  fontWeight: 700,
                  letterSpacing: "1px",
                }}
              >
                <div
                  style={{
                    width: "9px",
                    height: "9px",
                    backgroundColor: "#FFC400",
                    transform: "rotate(45deg)",
                  }}
                />
                <span>{badge}</span>
              </div>
            </div>

            <div
              style={{
                fontSize: "46px",
                fontWeight: 700,
                color: "#F5F6F8",
                letterSpacing: "-1.4px",
                lineHeight: 1.15,
              }}
            >
              {title}
            </div>

            <div
              style={{
                fontSize: "22px",
                color: "#B8C2CE",
                lineHeight: 1.4,
              }}
            >
              {subtitle}
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "1px solid #344152",
              paddingTop: "22px",
            }}
          >
            <span style={{ fontSize: "17px", color: "#8B98A8" }}>
              Links diretos para seções · Modo Apresentação · Curadoria SemVer
            </span>
            <span style={{ fontSize: "17px", fontWeight: 700, color: "#FFC400" }}>
              auronforge · minerva
            </span>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=300",
      },
    }
  );
}
