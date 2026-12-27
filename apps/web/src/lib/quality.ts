import type {
  ArtifactSection,
  ArtifactType,
  QualityCheck,
  QualityReport,
  QualitySeverity,
} from "@minerva/shared";
import type { PreparedFile } from "./storage";

const SECRET_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: "Private Key PEM", regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { name: "OpenAI / Stripe / Anthropic Key", regex: /\bsk-(?:proj-|live-|test-|ant-)?[A-Za-z0-9_-]{24,}\b/g },
  { name: "Google API Key", regex: /\bAIza[0-9A-Za-z_-]{30,}\b/g },
  { name: "GitHub Token", regex: /\bgh[pousr]_[A-Za-z0-9_]{24,}\b/g },
  { name: "AWS Access Key", regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: "Resend API Key", regex: /\bre_[A-Za-z0-9_]{20,}\b/g },
];

function isTextMime(mime: string): boolean {
  return (
    mime.startsWith("text/") ||
    mime.includes("javascript") ||
    mime.includes("json") ||
    mime.includes("xml") ||
    mime.includes("svg") ||
    mime.includes("mermaid")
  );
}

function maskSecret(raw: string): string {
  if (raw.length <= 10) return "***";
  return `${raw.slice(0, 6)}…${raw.slice(-3)}`;
}

function extractRelativeRefs(type: ArtifactType, entryContent: string): string[] {
  const refs = new Set<string>();

  if (type === "html") {
    const attrRegex = /\b(?:href|src)\s*=\s*["']([^"']+)["']/gi;
    let m: RegExpExecArray | null;
    while ((m = attrRegex.exec(entryContent)) !== null) {
      const val = m[1].trim();
      if (
        !val ||
        val.startsWith("#") ||
        val.startsWith("mailto:") ||
        val.startsWith("tel:") ||
        val.startsWith("javascript:") ||
        val.startsWith("data:") ||
        val.startsWith("http://") ||
        val.startsWith("https://") ||
        val.startsWith("//")
      ) {
        continue;
      }
      refs.add(val.split("?")[0].split("#")[0]);
    }
  } else if (type === "markdown") {
    const imgRegex = /!\[[^\]]*\]\(([^)\s]+)\)/g;
    let m: RegExpExecArray | null;
    while ((m = imgRegex.exec(entryContent)) !== null) {
      const val = m[1].trim();
      if (!val || /^https?:|^data:|^#|^\/\//i.test(val)) continue;
      refs.add(val.split("?")[0].split("#")[0]);
    }
  }

  return Array.from(refs);
}

export function analyzeArtifactQuality(
  files: PreparedFile[],
  type: ArtifactType,
  entryFile: string,
  sections: ArtifactSection[]
): QualityReport {
  const checks: QualityCheck[] = [];

  // 1. Secret / Credential Leak Scan
  const leakedHits: string[] = [];
  for (const f of files) {
    if (!isTextMime(f.mimeType)) continue;
    const text = f.buffer.toString("utf-8");
    for (const pattern of SECRET_PATTERNS) {
      pattern.regex.lastIndex = 0;
      const match = pattern.regex.exec(text);
      if (match) {
        leakedHits.push(`${pattern.name} em ${f.path} (${maskSecret(match[0])})`);
      }
    }
  }

  if (leakedHits.length > 0) {
    checks.push({
      id: "secret-scan",
      label: "Possível credencial ou segredo detectado",
      severity: "error",
      detail: `Revise antes de publicar: ${leakedHits.slice(0, 3).join("; ")}.`,
    });
  } else {
    checks.push({
      id: "secret-scan",
      label: "Varredura de segredos limpa",
      severity: "pass",
      detail: "Nenhuma chave de API ou chave privada aparente encontrada nos arquivos.",
    });
  }

  const entry = files.find((f) => f.path === entryFile);
  const entryText = entry && isTextMime(entry.mimeType) ? entry.buffer.toString("utf-8") : "";

  // 2. Mobile Responsiveness (HTML)
  if (type === "html") {
    const hasViewport = /<meta[^>]+name\s*=\s*["']viewport["']/i.test(entryText);
    const hasRigidWidth = /(?:^|[;{\s])width\s*:\s*(?:1[0-9]{3}|[2-9][0-9]{3})px/i.test(entryText);
    if (!hasViewport) {
      checks.push({
        id: "mobile-viewport",
        label: "Meta viewport ausente",
        severity: "warn",
        detail: 'Inclua <meta name="viewport" content="width=device-width, initial-scale=1.0"> para boa leitura no celular/WhatsApp.',
      });
    } else if (hasRigidWidth) {
      checks.push({
        id: "mobile-viewport",
        label: "Largura fixa larga detectada",
        severity: "warn",
        detail: "Detectado width >= 1000px fixo. Prefira max-width e grids fluidos para celular e tablet.",
      });
    } else {
      checks.push({
        id: "mobile-viewport",
        label: "Pronto para mobile/tablet",
        severity: "pass",
        detail: "Viewport responsivo configurado sem larguras fixas bloqueantes.",
      });
    }
  }

  // 3. Anchorable Sections for Deep-Links (#1) & Presentation Mode (#2)
  if (type === "html" || type === "markdown") {
    if (sections.length > 0) {
      checks.push({
        id: "sections",
        label: `${sections.length} ${sections.length === 1 ? "seção ancorável" : "seções ancoráveis"}`,
        severity: "pass",
        detail: "Links diretos (#secao) e navegação do Modo Apresentação habilitados.",
      });
    } else {
      checks.push({
        id: "sections",
        label: "Nenhuma seção ancorável detectada",
        severity: "warn",
        detail:
          type === "html"
            ? 'Adicione data-minerva-section="Nome" nos blocos principais para habilitar links diretos e Modo Apresentação.'
            : "Adicione títulos Markdown (# / ## / ###) para habilitar sumário e links diretos por seção.",
      });
    }
  }

  // 4. Broken relative internal assets
  if (type === "html" || type === "markdown") {
    const refs = extractRelativeRefs(type, entryText);
    const entryDir = entryFile.includes("/") ? entryFile.slice(0, entryFile.lastIndexOf("/") + 1) : "";
    const existingSet = new Set(files.map((f) => f.path.toLowerCase()));
    const missing: string[] = [];

    for (const ref of refs) {
      const clean = ref.replace(/^\.\//, "");
      if (clean.startsWith("/")) continue; // root-relative link, skip
      const direct = `${entryDir}${clean}`.toLowerCase();
      if (!existingSet.has(direct) && !existingSet.has(clean.toLowerCase())) {
        missing.push(ref);
      }
    }

    if (missing.length > 0) {
      checks.push({
        id: "internal-assets",
        label: `${missing.length} ${missing.length === 1 ? "referência interna ausente" : "referências internas ausentes"}`,
        severity: "warn",
        detail: `Arquivos referenciados mas não enviados no pacote: ${missing.slice(0, 4).join(", ")}.`,
      });
    } else {
      checks.push({
        id: "internal-assets",
        label: "Assets e referências íntegros",
        severity: "pass",
        detail: "Todos os arquivos relativos referenciados estão presentes no pacote.",
      });
    }
  }

  // 5. Payload Weight for Mobile/4G Sharing
  const totalBytes = files.reduce((acc, f) => acc + f.buffer.byteLength, 0);
  const heavyFile = files.find((f) => f.buffer.byteLength > 2 * 1024 * 1024);
  if (totalBytes > 5 * 1024 * 1024 || heavyFile) {
    checks.push({
      id: "bundle-weight",
      label: "Pacote pesado para abertura em 4G",
      severity: "warn",
      detail: `Total ${(totalBytes / 1024 / 1024).toFixed(2)} MB${heavyFile ? ` (${heavyFile.path} > 2 MB)` : ""}. Considere comprimir imagens.`,
    });
  } else {
    checks.push({
      id: "bundle-weight",
      label: "Peso otimizado para compartilhamento",
      severity: "pass",
      detail: `Pacote leve (${(totalBytes / 1024).toFixed(1)} KB) para abertura rápida no WhatsApp.`,
    });
  }

  // Score calculation
  let score = 100;
  let status: QualitySeverity = "pass";
  for (const c of checks) {
    if (c.severity === "error") {
      score -= 35;
      status = "error";
    } else if (c.severity === "warn") {
      score -= 12;
      if (status === "pass") status = "warn";
    }
  }

  return {
    score: Math.max(0, score),
    status,
    checks,
  };
}
