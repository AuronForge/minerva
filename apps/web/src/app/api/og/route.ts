import { NextResponse } from "next/server";
import { getArtifactRecord } from "@/lib/artifacts";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncate(str: string, max: number): string {
  return str.length > max ? `${str.slice(0, max - 1)}…` : str;
}

/**
 * Generates an official Prisma Editorial Tech Open Graph card (1200x630 SVG)
 * with the Aperture Crest Mark, Blueprint Grid, Petrol/Cyan palette & AuronForge Gold accent.
 * Never leaks confidential details of restricted artifacts.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const slug = url.searchParams.get("slug");
  const record = slug ? await getArtifactRecord(slug) : null;

  const isRestricted = record?.accessMode === "restricted";
  const title = record
    ? isRestricted
      ? "Artefato Restrito · Acesso Autorizado"
      : truncate(record.title, 58)
    : "Minerva · Hub de Artefatos de IA";

  const subtitle = record
    ? isRestricted
      ? "Faça login com seu e-mail autorizado via código OTP de 6 dígitos para visualizar este material."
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
          104
        )
    : "Dashboards interativos, análises, propostas comerciais e documentações.";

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

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="grid" width="44" height="44" patternUnits="userSpaceOnUse">
      <path d="M 44 0 L 0 0 0 44" fill="none" stroke="rgba(113, 209, 246, 0.08)" stroke-width="1"/>
    </pattern>
    <radialGradient id="glow" cx="85%" cy="15%" r="55%">
      <stop offset="0%" stop-color="rgba(0, 166, 226, 0.22)"/>
      <stop offset="100%" stop-color="rgba(16, 20, 25, 0)"/>
    </radialGradient>
  </defs>

  <rect width="1200" height="630" fill="#101419"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>

  <rect x="44" y="44" width="1112" height="542" rx="20" fill="#171E26" stroke="#344152" stroke-width="1.5"/>
  <rect x="44" y="44" width="1112" height="4" rx="2" fill="#00A6E2"/>

  <!-- Aperture Crest Mark -->
  <g transform="translate(88, 86) scale(0.45)">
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
  </g>
  <text x="158" y="117" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="28" fill="#F5F6F8" font-weight="700" letter-spacing="-0.8">Minerva</text>
  <text x="159" y="138" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="13" fill="#8B98A8" font-weight="500">by AuronForge</text>

  <!-- Status / Type Badge -->
  <rect x="92" y="196" width="${Math.min(540, badge.length * 10.2 + 44)}" height="36" rx="18" fill="rgba(0, 166, 226, 0.16)" stroke="rgba(113, 209, 246, 0.35)" stroke-width="1"/>
  <rect x="108" y="210" width="8" height="8" transform="rotate(45 112 214)" fill="#FFC400"/>
  <text x="128" y="219" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="13" font-weight="700" fill="#71D1F6" letter-spacing="1.2">${escapeXml(badge)}</text>

  <!-- Main Title -->
  <text x="92" y="308" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="48" fill="#F5F6F8" font-weight="700" letter-spacing="-1.6">${escapeXml(title)}</text>

  <!-- Subtitle -->
  <text x="92" y="370" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="22" fill="#B8C2CE">${escapeXml(subtitle)}</text>

  <!-- Footer -->
  <line x1="92" y1="490" x2="1108" y2="490" stroke="#344152" stroke-width="1"/>
  <text x="92" y="536" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="17" fill="#8B98A8">Links diretos para seções · Modo Apresentação · Curadoria SemVer</text>
  <text x="1108" y="536" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="17" fill="#FFC400">auronforge · minerva</text>
</svg>`;

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
