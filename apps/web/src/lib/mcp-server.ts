import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  AURONFORGE_AUTHORING_GUIDELINES,
  AURONFORGE_GUIDELINES_URI,
  buildArtifactTemplateKit,
  listArtifactTemplates,
  type SessionUser,
} from "@minerva/shared";
import { z } from "zod";
import { getArtifactAnalyticsSummary } from "./analytics";
import {
  deleteArtifactBySlug,
  getArtifactDetailForUser,
  listArtifactsForUser,
  publishArtifact,
  readArtifactContentForMcp,
  updateArtifactMetadata,
} from "./artifacts";
import { readArtifactCommentsForMcp } from "./comments";
import { listProjectsForUser } from "./projects";
import { instantiateTemplateArtifact } from "./templates";

const fileSchema = z.object({
  path: z.string().min(1).describe("Relative file path inside the bundle, e.g. 'index.html', 'styles.css', 'report.md'"),
  content: z.string().describe("UTF-8 text or base64 when encoding='base64'"),
  encoding: z.enum(["utf-8", "base64"]).optional(),
  mimeType: z.string().optional(),
});

export function createMinervaMcpServer(actor: SessionUser, baseUrl?: string): McpServer {
  const server = new McpServer({
    name: "minerva-auronforge",
    version: "1.1.0",
  });

  // Resource: AuronForge Authoring Guidelines (US-18)
  server.resource(
    "auronforge-guidelines",
    AURONFORGE_GUIDELINES_URI,
    {
      description:
        "AuronForge Authoring Guidelines: visual standards, mobile/tablet responsiveness, SemVer conventions, and data-minerva-section markers for Section Deep-Links & Presentation Mode.",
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

  // Prompt: Brief template for creating Minerva-ready artifacts (US-18)
  server.prompt(
    "minerva_authoring_brief",
    "Generate a structured prompt/brief following AuronForge Guidelines to build a dashboard, analysis, commercial proposal, or documentation ready for Minerva.",
    {
      artifactKind: z
        .enum(["dashboard", "analise", "proposta", "documentacao"])
        .describe("Type of business/technical deliverable to create"),
      topic: z.string().min(2).describe("Topic, client, or objective of the artifact"),
    },
    async ({ artifactKind, topic }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Crie um artefato do tipo "${artifactKind}" sobre "${topic}" pronto para publicação no Minerva (AuronForge).\n\nSiga rigorosamente estas diretrizes:\n\n${AURONFORGE_AUTHORING_GUIDELINES}`,
          },
        },
      ],
    })
  );

  server.tool(
    "minerva_publish_artifact",
    "Publish an HTML/CSS/JS or Markdown artifact to Minerva (AuronForge). Always creates a Draft (Rascunho) version for curation with SemVer (1.0.0 -> 1.0.1 -> 1.0.2). Read resource minerva://guidelines/auronforge before authoring HTML/Markdown so sections and Presentation Mode work automatically.",
    {
      title: z.string().min(1).max(160).describe("Human-readable title"),
      description: z.string().max(1000).optional().describe("Short summary used in Dashboard and WhatsApp Open Graph preview"),
      type: z.enum(["html", "markdown", "mermaid", "data"]).optional().describe("Auto-detected if omitted"),
      slug: z
        .string()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        .optional()
        .describe("Optional custom slug; reusing an existing slug publishes the next SemVer draft version"),
      projectSlug: z
        .string()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        .optional()
        .describe("Optional Project/Collection slug to group this artifact and inherit email permissions"),
      accessMode: z
        .enum(["public", "unlisted", "restricted"])
        .optional()
        .default("unlisted")
        .describe("Access level: 'unlisted' (link-only), 'public' (listed), or 'restricted' (authorized emails/domains via OTP)"),
      labels: z.array(z.string()).optional().describe("Classification labels (e.g. ['proposta', 'q4'])"),
      version: z
        .string()
        .regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
        .optional()
        .describe("Optional explicit SemVer (e.g. '1.0.2'). If omitted, auto-bumps from latest version."),
      bump: z
        .enum(["patch", "minor", "major"])
        .optional()
        .default("patch")
        .describe("SemVer bump strategy when updating an existing slug without explicit version"),
      changelog: z.string().max(500).optional().describe("Summary of what changed in this version"),
      entryFile: z.string().optional().describe("Main file path when uploading multiple files"),
      content: z.string().optional().describe("Single-file HTML or Markdown content"),
      css: z.string().optional().describe("Optional CSS when using single-file HTML"),
      js: z.string().optional().describe("Optional JavaScript when using single-file HTML"),
      files: z.array(fileSchema).optional().describe("Multi-file bundle"),
    },
    async (args) => {
      // MCP always publishes in Draft (Rascunho) for human curation!
      const res = await publishArtifact(
        {
          ...args,
          status: "draft",
          allowUpdate: true,
        },
        actor,
        { baseUrl, forceDraft: true }
      );

      const q = res.version.quality;
      const qualityAlerts = q
        ? q.checks
            .filter((c) => c.severity !== "pass")
            .map((c) => `[${c.severity.toUpperCase()}] ${c.label}: ${c.detail}`)
        : [];
      const lines = [
        res.isNewVersion
          ? `Nova versão v${res.version.version} criada em RASCUNHO para "${res.artifact.title}".`
          : `Artefato "${res.artifact.title}" (v${res.version.version}) criado em RASCUNHO no Minerva.`,
        `Link de revisão / curadoria: ${res.versionUrl}`,
        `Link público após aprovação: ${res.url}`,
        `Seções detectadas (${res.version.sections.length}): ${res.version.sections.map((s) => `#${s.id}`).join(", ") || "nenhuma"}`,
        q ? `Quality Gate: ${q.score}/100 (${q.status.toUpperCase()})${qualityAlerts.length ? ` — ${qualityAlerts.join(" | ")}` : ""}` : "",
        `Status: Rascunho (aprove na interface do Minerva para tornar Publicado).`,
      ].filter(Boolean);

      return {
        content: [
          {
            type: "text",
            text: `${lines.join("\n")}\n\n${JSON.stringify(res, null, 2)}`,
          },
        ],
      };
    }
  );

  server.tool(
    "minerva_list_projects",
    "List available Projects/Collections in Minerva so you can associate published artifacts to the right client or initiative.",
    {},
    async () => {
      const items = await listProjectsForUser(actor, baseUrl);
      return {
        content: [{ type: "text", text: JSON.stringify({ items, total: items.length }, null, 2) }],
      };
    }
  );

  server.tool(
    "minerva_list_artifacts",
    "List artifacts in Minerva filtered by search, type, accessMode, curation status, projectSlug, or label.",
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
      const res = await listArtifactsForUser(args, actor, { baseUrl });
      return {
        content: [{ type: "text", text: JSON.stringify(res, null, 2) }],
      };
    }
  );

  server.tool(
    "minerva_get_artifact",
    "Get full metadata, SemVer version history, detected sections, and permissions summary for a Minerva artifact.",
    {
      slug: z.string().min(1),
    },
    async ({ slug }) => {
      const res = await getArtifactDetailForUser(slug, actor, baseUrl);
      if (!res) {
        return {
          isError: true,
          content: [{ type: "text", text: `Artefato "${slug}" não encontrado ou sem permissão.` }],
        };
      }
      return {
        content: [{ type: "text", text: JSON.stringify(res.detail, null, 2) }],
      };
    }
  );

  server.tool(
    "minerva_read_artifact_content",
    "Read the source content of a Minerva artifact. Strictly OPT-IN: only succeeds if 'Permitir leitura via MCP' (allowMcpRead) is explicitly enabled on that artifact.",
    {
      slug: z.string().min(1),
      version: z.string().optional().describe("Optional SemVer version (defaults to latestVersion)"),
    },
    async ({ slug, version }) => {
      try {
        const data = await readArtifactContentForMcp(slug, actor, version);
        return {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        };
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
    "Read comments and meeting annotations left on a Minerva artifact (grouped with sectionId and status). Strictly OPT-IN: only succeeds if 'Permitir leitura via MCP' (allowMcpRead) is enabled on that artifact.",
    {
      slug: z.string().min(1),
      version: z.string().optional().describe("Optional SemVer version filter"),
      status: z.enum(["open", "resolved"]).optional().describe("Filter by comment status ('open' recommended for post-meeting revisions)"),
    },
    async ({ slug, version, status }) => {
      try {
        const data = await readArtifactCommentsForMcp(slug, actor, { version, status });
        return {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: "text", text: err instanceof Error ? err.message : "Leitura de comentários não permitida." }],
        };
      }
    }
  );

  server.tool(
    "minerva_update_artifact",
    "Update title, description, projectSlug, accessMode, or labels of a Minerva artifact.",
    {
      slug: z.string().min(1),
      title: z.string().min(1).max(160).optional(),
      description: z.string().max(1000).nullable().optional(),
      projectSlug: z.string().nullable().optional(),
      accessMode: z.enum(["public", "unlisted", "restricted"]).optional(),
      labels: z.array(z.string()).optional(),
    },
    async ({ slug, ...patch }) => {
      const updated = await updateArtifactMetadata(slug, patch, actor, baseUrl);
      if (!updated) {
        return {
          isError: true,
          content: [{ type: "text", text: `Artefato "${slug}" não encontrado.` }],
        };
      }
      return {
        content: [{ type: "text", text: JSON.stringify(updated, null, 2) }],
      };
    }
  );

  server.tool(
    "minerva_list_templates",
    "List official AuronForge artifact templates (Commercial Proposal, Executive Dashboard, Executive Analysis, Technical RFC) with their AI Context (.md), example file, and generation prompt.",
    {},
    async () => {
      const items = listArtifactTemplates();
      return {
        content: [{ type: "text", text: JSON.stringify({ items, total: items.length }, null, 2) }],
      };
    }
  );

  server.tool(
    "minerva_get_template_kit",
    "Retrieve the complete AI Authoring Kit for an official AuronForge template: the example artifact file, the AI Context instructions (.md), and the user data-generation prompt.",
    {
      templateId: z
        .enum(["proposta-comercial", "dashboard-executivo", "analise-executiva", "rfc-tecnica"])
        .describe("Template ID from minerva_list_templates"),
      clientName: z.string().max(120).optional(),
      topic: z.string().max(160).optional(),
    },
    async ({ templateId, clientName, topic }) => {
      const kit = buildArtifactTemplateKit(templateId, { clientName, topic });
      if (!kit) {
        return {
          isError: true,
          content: [{ type: "text", text: `Template "${templateId}" não encontrado.` }],
        };
      }
      return {
        content: [{ type: "text", text: JSON.stringify(kit, null, 2) }],
      };
    }
  );

  server.tool(
    "minerva_create_from_template",
    "Instantiate an official AuronForge template into a Draft (Rascunho v1.0.0) artifact on Minerva.",
    {
      templateId: z
        .enum(["proposta-comercial", "dashboard-executivo", "analise-executiva", "rfc-tecnica"])
        .describe("Template ID from minerva_list_templates"),
      title: z.string().min(1).max(160),
      description: z.string().max(1000).optional(),
      clientName: z.string().max(120).optional(),
      projectSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
      accessMode: z.enum(["public", "unlisted", "restricted"]).optional().default("unlisted"),
      labels: z.array(z.string()).optional(),
    },
    async ({ templateId, ...rest }) => {
      const res = await instantiateTemplateArtifact(templateId, rest, actor, {
        baseUrl,
        forceDraft: true,
      });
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
    "Get pre-meeting reading analytics and section engagement summary for an artifact (views, unique readers, authorized recipients read status, and top sections).",
    {
      slug: z.string().min(1),
      days: z.number().int().min(1).max(365).optional().default(30),
    },
    async ({ slug, days }) => {
      try {
        const data = await getArtifactAnalyticsSummary(slug, actor, days);
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (err) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: err instanceof Error ? err.message : "Erro ao consultar analytics.",
            },
          ],
        };
      }
    }
  );

  server.tool(
    "minerva_delete_artifact",
    "Permanently delete a Minerva artifact and all its stored SemVer versions.",
    {
      slug: z.string().min(1),
    },
    async ({ slug }) => {
      const deleted = await deleteArtifactBySlug(slug, actor);
      if (!deleted) {
        return {
          isError: true,
          content: [{ type: "text", text: `Artefato "${slug}" não encontrado.` }],
        };
      }
      return {
        content: [{ type: "text", text: `Artefato "${slug}" excluído com sucesso.` }],
      };
    }
  );

  return server;
}
