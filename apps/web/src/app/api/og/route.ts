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
 * Generates an editorial Open Graph card (1200x630 SVG) for rich previews on WhatsApp, Slack, and LinkedIn.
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
      : truncate(record.title, 62)
    : "Minerva · Hub de Artefatos de IA";

  const subtitle = record
    ? isRestricted
      ? "Faça login com seu e-mail autorizado para visualizar este material da AuronForge."
      : truncate(
          record.description ||
            `Artefato ${record.type === "html" ? "Interativo HTML/JS" : "Editorial Markdown"} · v${record.publishedVersion || record.latestVersion}`,
          105
        )
    : "Dashboards interativos, análises, propostas comerciais e documentações.";

  const badge = record
    ? isRestricted
      ? "ACESSO RESTRITO POR E-MAIL"
      : record.type === "html"
        ? `HTML / INTERATIVO · v${record.publishedVersion || record.latestVersion}`
        : `MARKDOWN / DOCS · v${record.publishedVersion || record.latestVersion}`
    : "AURONFORGE · MINERVA";

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FAF8F4"/>
      <stop offset="100%" stop-color="#EFE7D8"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="44" y="44" width="1112" height="542" rx="28" fill="#FFFFFF" stroke="#E6E0D4" stroke-width="2"/>

  <!-- Brand Header -->
  <rect x="92" y="96" width="44" height="44" rx="11" fill="#F7EBD9"/>
  <path d="M104 128V111L114 120L124 111V128" stroke="#A65D1A" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <circle cx="114" cy="107" r="3.2" fill="#A65D1A"/>
  <text x="152" y="116" font-family="Georgia, serif" font-size="28" fill="#1A1815" font-weight="600">Minerva</text>
  <text x="152" y="138" font-family="Segoe UI, system-ui, sans-serif" font-size="13" fill="#8C8477" letter-spacing="2.5">AURONFORGE AI HUB</text>

  <!-- Type / Status Badge -->
  <rect x="92" y="192" width="${Math.min(540, badge.length * 10.5 + 36)}" height="36" rx="18" fill="#F7EBD9"/>
  <text x="110" y="215" font-family="Segoe UI, system-ui, sans-serif" font-size="14" font-weight="700" fill="#A65D1A" letter-spacing="1.2">${escapeXml(badge)}</text>

  <!-- Main Title -->
  <text x="92" y="305" font-family="Georgia, serif" font-size="54" fill="#1A1815" font-weight="600">${escapeXml(title)}</text>

  <!-- Subtitle -->
  <text x="92" y="372" font-family="Segoe UI, system-ui, sans-serif" font-size="24" fill="#625B50">${escapeXml(subtitle)}</text>

  <!-- Footer -->
  <line x1="92" y1="490" x2="1108" y2="490" stroke="#E6E0D4" stroke-width="1.5"/>
  <text x="92" y="536" font-family="Segoe UI, system-ui, sans-serif" font-size="18" fill="#8C8477">Links diretos para seções · Modo Apresentação · Curadoria SemVer</text>
  <text x="1108" y="536" text-anchor="end" font-family="monospace" font-size="18" fill="#1E3A5F">auronforge · minerva</text>
</svg>`;

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
