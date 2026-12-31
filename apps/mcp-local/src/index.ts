#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  AURONFORGE_AUTHORING_GUIDELINES,
  AURONFORGE_GUIDELINES_URI,
  getExtension,
  guessMimeType,
  isBinaryExtension,
  type ArtifactFileInput,
} from "@minerva/shared";
import { z } from "zod";
import { MinervaApiClient } from "./client.js";

const IGNORED_DIRS = new Set([
  "node_modules", ".git", ".next", ".nuxt", ".svelte-kit", ".venv", "__pycache__", ".idea", ".vscode",
]);
const IGNORED_FILES = new Set([".DS_Store", "Thumbs.db", ".env", ".env.local", ".env.production"]);
const MAX_DIR_FILES = 150;
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;

function getClient(): MinervaApiClient {
  const url = process.env.MINERVA_URL || process.env.MINERVA_BASE_URL || "http://localhost:4302";
  const apiKey = process.env.MINERVA_API_KEY || "minerva-dev-key-local";
  return new MinervaApiClient(url, apiKey);
}

async function readLocalFileAsArtifactInput(
  absolutePath: string,
  relativePath: string
): Promise<{ file: ArtifactFileInput; bytes: number }> {
  const buffer = await fs.readFile(absolutePath);
  const binary = isBinaryExtension(relativePath);
  return {
    file: {
      path: relativePath.replace(/\\/g, "/"),
      content: binary ? buffer.toString("base64") : buffer.toString("utf-8"),
      encoding: binary ? "base64" : "utf-8",
      mimeType: guessMimeType(relativePath),
    },
    bytes: buffer.byteLength,
  };
}

async function collectDirectoryFiles(rootDir: string): Promise<ArtifactFileInput[]> {
  const files: ArtifactFileInput[] = [];
  let totalBytes = 0;

  async function walk(currentDir: string) {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        await walk(path.join(currentDir, entry.name));
      } else if (entry.isFile()) {
        if (IGNORED_FILES.has(entry.name) || entry.name.startsWith(".env.")) continue;
        if (files.length >= MAX_DIR_FILES) {
          throw new Error(`Directory exceeds limit of ${MAX_DIR_FILES} files.`);
        }
        const absPath = path.join(currentDir, entry.name);
        const relPath = path.relative(rootDir, absPath).replace(/\\/g, "/");
        const { file, bytes } = await readLocalFileAsArtifactInput(absPath, relPath);
        totalBytes += bytes;
        if (totalBytes > MAX_TOTAL_BYTES) {
          throw new Error(
            `Directory bundle exceeds maximum size (${Math.round(MAX_TOTAL_BYTES / 1024 / 1024)} MB).`
          );
        }
        files.push(file);
      }
    }
  }

  await walk(rootDir);
  return files;
}

const fileInputSchema = z.object({
  path: z.string().min(1),
  content: z.string(),
  encoding: z.enum(["utf-8", "base64"]).optional(),
  mimeType: z.string().optional(),
});

const server = new McpServer({
  name: "minerva-local-auronforge",
  version: "1.1.0",
});

// Resource: AuronForge Authoring Guidelines (US-18)
server.resource(
  "auronforge-guidelines",
  AURONFORGE_GUIDELINES_URI,
  {
    description:
      "AuronForge Authoring Guidelines for Minerva: responsive mobile/tablet design, data-minerva-section markers for Section Deep-Links & Presentation Mode, and SemVer curation rules.",
    mimeType: "text/markdown",
  },
  async () => ({
    contents: [
      {
        uri: AURONFORGE_GUIDELINES_URI,
        mimeType: "text/markdown",
        text: AURONFORGE_AUTHORING_GUIDELINES,
      },
    ],
  })
);

server.prompt(
  "minerva_authoring_brief",
  "Generate a brief following AuronForge Guidelines to build a dashboard, analysis, commercial proposal, or documentation for Minerva.",
  {
    artifactKind: z.enum(["dashboard", "analise", "proposta", "documentacao"]),
    topic: z.string().min(2),
  },
  async ({ artifactKind, topic }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: `Crie um artefato do tipo "${artifactKind}" sobre "${topic}" pronto para publicação no Minerva (AuronForge).\n\n${AURONFORGE_AUTHORING_GUIDELINES}`,
        },
      },
    ],
  })
);

server.tool(
  "minerva_publish_file",
  "Read a local HTML or Markdown file from disk and publish it to Minerva as a Draft (Rascunho) version with SemVer for curation.",
  {
    filePath: z.string().min(1).describe("Absolute or relative path to local .html or .md file"),
    title: z.string().min(1).max(160).optional(),
    description: z.string().max(1000).optional(),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    projectSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    accessMode: z.enum(["public", "unlisted", "restricted"]).optional().default("unlisted"),
    labels: z.array(z.string()).optional(),
    version: z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/).optional(),
    bump: z.enum(["patch", "minor", "major"]).optional().default("patch"),
    changelog: z.string().max(500).optional(),
  },
  async (args) => {
    const absPath = path.resolve(args.filePath);
    const stat = await fs.stat(absPath);
    if (!stat.isFile()) {
      return { isError: true, content: [{ type: "text", text: `Path is not a file: ${absPath}` }] };
    }

    const fileName = path.basename(absPath);
    const ext = getExtension(fileName);
    const { file } = await readLocalFileAsArtifactInput(absPath, fileName);
    const defaultTitle = fileName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");

    const res = await getClient().publish({
      title: args.title || defaultTitle,
      description: args.description,
      slug: args.slug,
      projectSlug: args.projectSlug,
      type:
        ext === ".md" || ext === ".markdown"
          ? "markdown"
          : ext === ".html" || ext === ".htm"
            ? "html"
            : ext === ".mmd" || ext === ".mermaid"
              ? "mermaid"
              : ext === ".csv" || ext === ".tsv" || ext === ".json"
                ? "data"
                : undefined,
      accessMode: args.accessMode,
      labels: args.labels,
      version: args.version,
      bump: args.bump,
      changelog: args.changelog,
      entryFile: fileName,
      files: [file],
      allowUpdate: true,
    });

    const q = res.version.quality;
    return {
      content: [
        {
          type: "text",
          text: [
            `Arquivo "${fileName}" salvo como RASCUNHO v${res.version.version} no Minerva.`,
            `Link para curadoria/aprovação: ${res.versionUrl}`,
            `Seções detectadas: ${res.version.sections.map((s) => `#${s.id}`).join(", ") || "nenhuma"}`,
            q ? `Quality Gate: ${q.score}/100 (${q.status.toUpperCase()})` : "",
            "",
            JSON.stringify(res, null, 2),
          ]
            .filter(Boolean)
            .join("\n"),
        },
      ],
    };
  }
);

server.tool(
  "minerva_publish_directory",
  "Pack an entire local directory (HTML + CSS + JS + assets) and publish it as a Draft (Rascunho) multi-file SemVer artifact on Minerva.",
  {
    directoryPath: z.string().min(1),
    title: z.string().min(1).max(160).optional(),
    description: z.string().max(1000).optional(),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    projectSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    entryFile: z.string().optional(),
    accessMode: z.enum(["public", "unlisted", "restricted"]).optional().default("unlisted"),
    labels: z.array(z.string()).optional(),
    version: z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/).optional(),
    bump: z.enum(["patch", "minor", "major"]).optional().default("patch"),
    changelog: z.string().max(500).optional(),
  },
  async (args) => {
    const absDir = path.resolve(args.directoryPath);
    const stat = await fs.stat(absDir);
    if (!stat.isDirectory()) {
      return { isError: true, content: [{ type: "text", text: `Path is not a directory: ${absDir}` }] };
    }
    const files = await collectDirectoryFiles(absDir);
    if (files.length === 0) {
      return { isError: true, content: [{ type: "text", text: `No publishable files found in: ${absDir}` }] };
    }

    const dirName = path.basename(absDir);
    const res = await getClient().publish({
      title: args.title || dirName,
      description: args.description,
      slug: args.slug,
      projectSlug: args.projectSlug,
      entryFile: args.entryFile,
      accessMode: args.accessMode,
      labels: args.labels,
      version: args.version,
      bump: args.bump,
      changelog: args.changelog,
      files,
      allowUpdate: true,
    });

    return {
      content: [
        {
          type: "text",
          text: [
            `Diretório "${dirName}" (${files.length} arquivos) salvo como RASCUNHO v${res.version.version}.`,
            `Link para curadoria/aprovação: ${res.versionUrl}`,
            `Seções detectadas: ${res.version.sections.map((s) => `#${s.id}`).join(", ") || "nenhuma"}`,
            "",
            JSON.stringify(res, null, 2),
          ].join("\n"),
        },
      ],
    };
  }
);

server.tool(
  "minerva_publish_artifact",
  "Publish inline HTML/CSS/JS or Markdown content to Minerva as a Draft (Rascunho) version with SemVer.",
  {
    title: z.string().min(1).max(160),
    description: z.string().max(1000).optional(),
    type: z.enum(["html", "markdown", "mermaid", "data"]).optional(),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    projectSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    accessMode: z.enum(["public", "unlisted", "restricted"]).optional().default("unlisted"),
    labels: z.array(z.string()).optional(),
    version: z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/).optional(),
    bump: z.enum(["patch", "minor", "major"]).optional().default("patch"),
    changelog: z.string().max(500).optional(),
    entryFile: z.string().optional(),
    content: z.string().optional(),
    css: z.string().optional(),
    js: z.string().optional(),
    files: z.array(fileInputSchema).optional(),
  },
  async (args) => {
    const res = await getClient().publish({ ...args, allowUpdate: true });
    return {
      content: [
        {
          type: "text",
          text: [
            `Salvo como RASCUNHO v${res.version.version} para "${res.artifact.title}".`,
            `Link para curadoria/aprovação: ${res.versionUrl}`,
            "",
            JSON.stringify(res, null, 2),
          ].join("\n"),
        },
      ],
    };
  }
);

server.tool("minerva_list_projects", "List available Projects/Collections in Minerva.", {}, async () => {
  const res = await getClient().listProjects();
  return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
});

server.tool(
  "minerva_list_artifacts",
  "List artifacts in Minerva.",
  {
    search: z.string().optional(),
    type: z.enum(["html", "markdown", "mermaid", "data"]).optional(),
    accessMode: z.enum(["public", "unlisted", "restricted"]).optional(),
    status: z.enum(["draft", "published"]).optional(),
    projectSlug: z.string().optional(),
    label: z.string().optional(),
    limit: z.number().int().min(1).max(100).optional().default(25),
  },
  async (args) => {
    const res = await getClient().list(args);
    return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
  }
);

server.tool(
  "minerva_get_artifact",
  "Get full metadata, SemVer versions, and detected sections for a Minerva artifact.",
  { slug: z.string().min(1) },
  async ({ slug }) => {
    const res = await getClient().get(slug);
    return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
  }
);

server.tool(
  "minerva_read_artifact_content",
  "Read the source content of a Minerva artifact (strictly opt-in: only succeeds if allowMcpRead is enabled on that artifact).",
  {
    slug: z.string().min(1),
    version: z.string().optional(),
  },
  async ({ slug, version }) => {
    try {
      const res = await getClient().readContent(slug, version);
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: "text", text: err instanceof Error ? err.message : "Leitura não permitida." }],
      };
    }
  }
);

server.tool(
  "minerva_list_comments",
  "Read comments and meeting annotations left on a Minerva artifact (strictly opt-in: only succeeds if allowMcpRead is enabled on that artifact).",
  {
    slug: z.string().min(1),
    version: z.string().optional(),
    status: z.enum(["open", "resolved"]).optional(),
  },
  async ({ slug, version, status }) => {
    try {
      const res = await getClient().listComments(slug, { version, status });
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: "text", text: err instanceof Error ? err.message : "Leitura de comentários não permitida." }],
      };
    }
  }
);

server.tool(
  "minerva_list_templates",
  "List official AuronForge artifact templates with their AI Context (.md), example file, and generation prompt.",
  {},
  async () => {
    const res = await getClient().listTemplates();
    return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
  }
);

server.tool(
  "minerva_get_template_kit",
  "Fetch the complete AI Authoring Kit (example file, AI Context .md, and generation prompt) for an official AuronForge template.",
  {
    templateId: z.enum(["proposta-comercial", "dashboard-executivo", "analise-executiva", "rfc-tecnica"]),
    clientName: z.string().max(120).optional(),
    topic: z.string().max(160).optional(),
  },
  async ({ templateId, clientName, topic }) => {
    const res = await getClient().getTemplateKit(templateId, { clientName, topic });
    return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
  }
);

server.tool(
  "minerva_create_from_template",
  "Create a new Draft (Rascunho v1.0.0) artifact in Minerva from an official AuronForge template.",
  {
    templateId: z.enum(["proposta-comercial", "dashboard-executivo", "analise-executiva", "rfc-tecnica"]),
    title: z.string().min(1).max(160),
    description: z.string().max(1000).optional(),
    clientName: z.string().max(120).optional(),
    projectSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    accessMode: z.enum(["public", "unlisted", "restricted"]).optional().default("unlisted"),
    labels: z.array(z.string()).optional(),
  },
  async ({ templateId, ...rest }) => {
    const res = await getClient().createFromTemplate(templateId, rest);
    return {
      content: [
        {
          type: "text",
          text: [
            `Rascunho v${res.version.version} criado a partir do template "${templateId}".`,
            `Link de curadoria: ${res.versionUrl}`,
            "",
            JSON.stringify(res, null, 2),
          ].join("\n"),
        },
      ],
    };
  }
);

server.tool(
  "minerva_get_artifact_analytics",
  "Get pre-meeting reading analytics and section engagement metrics for a Minerva artifact.",
  {
    slug: z.string().min(1),
    days: z.number().int().min(1).max(365).optional().default(30),
  },
  async ({ slug, days }) => {
    try {
      const res = await getClient().getAnalytics(slug, days);
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: "text", text: err instanceof Error ? err.message : "Erro ao obter analytics." }],
      };
    }
  }
);

server.tool(
  "minerva_update_artifact",
  "Update metadata, projectSlug, accessMode, or labels for an existing Minerva artifact.",
  {
    slug: z.string().min(1),
    title: z.string().min(1).max(160).optional(),
    description: z.string().max(1000).nullable().optional(),
    projectSlug: z.string().nullable().optional(),
    accessMode: z.enum(["public", "unlisted", "restricted"]).optional(),
    labels: z.array(z.string()).optional(),
  },
  async ({ slug, ...patch }) => {
    const res = await getClient().update(slug, patch);
    return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
  }
);

server.tool(
  "minerva_delete_artifact",
  "Delete a Minerva artifact and all its SemVer versions.",
  { slug: z.string().min(1) },
  async ({ slug }) => {
    const res = await getClient().delete(slug);
    return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Minerva Local MCP fatal error:", err);
  process.exit(1);
});
