import { z } from "zod";
import { sanitizeArtifactPath } from "./mime.js";
import { isValidSemVer } from "./semver.js";

export const artifactTypeSchema = z.enum(["html", "markdown", "mermaid", "data"]);

export const artifactAccessModeSchema = z.enum(["public", "unlisted", "restricted"]);

export const versionStatusSchema = z.enum(["draft", "published"]);

export const permissionRoleSchema = z.enum(["viewer", "editor"]);

export const semVerBumpSchema = z.enum(["patch", "minor", "major"]);

export const semVerSchema = z
  .string()
  .trim()
  .refine((v) => isValidSemVer(v), "Versão deve seguir SemVer MAJOR.MINOR.PATCH (ex.: 1.0.0)");

export const emailOrDomainSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine(
    (v) =>
      /^@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(v) ||
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
    "Informe um e-mail válido (ex.: joao@empresa.com) ou domínio (ex.: @empresa.com)"
  );

export const artifactFileInputSchema = z.object({
  path: z
    .string()
    .min(1, "Caminho do arquivo é obrigatório")
    .max(255)
    .transform((p) => sanitizeArtifactPath(p)),
  content: z.string(),
  encoding: z.enum(["utf-8", "base64"]).optional().default("utf-8"),
  mimeType: z.string().max(120).optional(),
});

export const publishArtifactSchema = z
  .object({
    title: z.string().min(1, "Título é obrigatório").max(160),
    description: z.string().max(1000).optional(),
    slug: z
      .string()
      .min(2)
      .max(64)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug deve conter apenas letras minúsculas, números e hífens")
      .optional(),
    projectSlug: z
      .string()
      .min(2)
      .max(64)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .nullable()
      .optional(),
    type: artifactTypeSchema.optional(),
    accessMode: artifactAccessModeSchema.optional().default("unlisted"),
    labels: z.array(z.string().min(1).max(40)).max(15).optional().default([]),
    /** Explicit SemVer version (e.g. "1.0.2"). If omitted, auto-bumps from latest version */
    version: semVerSchema.optional(),
    /** Auto-bump strategy when updating an existing artifact without explicit version */
    bump: semVerBumpSchema.optional().default("patch"),
    /** Draft by default (curation flow); Owner may optionally publish immediately via Web UI */
    status: versionStatusSchema.optional().default("draft"),
    allowMcpRead: z.boolean().optional(),
    changelog: z.string().max(500).optional(),
    entryFile: z.string().min(1).max(255).optional(),
    content: z.string().optional(),
    css: z.string().optional(),
    js: z.string().optional(),
    files: z.array(artifactFileInputSchema).min(1).max(200).optional(),
    allowUpdate: z.boolean().optional().default(true),
  })
  .refine((data) => Boolean(data.files && data.files.length > 0) || typeof data.content === "string", {
    message: "Informe 'content' (arquivo único) ou 'files' (um ou mais arquivos).",
  });

export const updateArtifactSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  description: z.string().max(1000).nullable().optional(),
  projectSlug: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .nullable()
    .optional(),
  accessMode: artifactAccessModeSchema.optional(),
  labels: z.array(z.string().min(1).max(40)).max(15).optional(),
  allowMcpRead: z.boolean().optional(),
});

export const listArtifactsQuerySchema = z.object({
  search: z.string().max(120).optional(),
  type: artifactTypeSchema.optional(),
  accessMode: artifactAccessModeSchema.optional(),
  status: versionStatusSchema.optional(),
  projectSlug: z.string().max(64).optional(),
  label: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export const createProjectSchema = z.object({
  name: z.string().min(1, "Nome do projeto é obrigatório").max(120),
  slug: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  description: z.string().max(1000).optional(),
  clientName: z.string().max(120).optional(),
  clientLogoUrl: z
    .string()
    .trim()
    .url("URL do logo deve ser válida (https://...)")
    .max(500)
    .optional()
    .or(z.literal("")),
  brandColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Cor deve estar no formato hexadecimal (ex.: #006B95)")
    .optional()
    .or(z.literal("")),
  customDomain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/,
      "Domínio customizado inválido (ex.: cliente.minerva.auronforge.com)"
    )
    .max(200)
    .optional()
    .or(z.literal("")),
});

export const updateProjectSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(1000).nullable().optional(),
  clientName: z.string().max(120).nullable().optional(),
  clientLogoUrl: z.string().trim().url().max(500).nullable().optional().or(z.literal("")),
  brandColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional()
    .or(z.literal("")),
  customDomain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/)
    .max(200)
    .nullable()
    .optional()
    .or(z.literal("")),
});

export const createCommentSchema = z.object({
  version: semVerSchema.optional(),
  sectionId: z.string().max(120).nullable().optional(),
  sectionTitle: z.string().max(200).nullable().optional(),
  authorName: z.string().trim().min(1, "Informe seu nome").max(80).optional(),
  authorEmail: z.string().trim().email("E-mail inválido").optional().or(z.literal("")),
  body: z.string().trim().min(1, "Escreva um comentário").max(2000),
});

export const updateCommentSchema = z.object({
  status: z.enum(["open", "resolved"]),
});

export const grantPermissionSchema = z.object({
  emailOrDomain: emailOrDomainSchema,
  role: permissionRoleSchema,
});

export const recordAnalyticsEventSchema = z.object({
  eventType: z.enum(["view", "section_view", "presentation_start", "pdf_export"]),
  version: semVerSchema.optional(),
  sectionId: z.string().max(120).nullable().optional(),
  sectionTitle: z.string().max(200).nullable().optional(),
  durationMs: z.number().int().min(0).max(3_600_000).optional().default(0),
  deviceType: z.enum(["desktop", "tablet", "mobile"]).optional().default("desktop"),
  fingerprint: z.string().max(80).optional(),
});

export const instantiateTemplateSchema = z.object({
  title: z.string().trim().min(1, "Título é obrigatório").max(160),
  description: z.string().trim().max(1000).optional(),
  projectSlug: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .nullable()
    .optional(),
  accessMode: artifactAccessModeSchema.optional().default("unlisted"),
  labels: z.array(z.string().min(1).max(40)).max(15).optional().default([]),
  clientName: z.string().trim().max(120).optional(),
  authorName: z.string().trim().max(120).optional(),
  slug: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  status: versionStatusSchema.optional().default("draft"),
});

export const createApiKeySchema = z.object({
  name: z.string().trim().min(2, "Informe um nome para identificar a chave (mín. 2 caracteres)").max(80),
  targetEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Informe um e-mail válido para o usuário da chave")
    .optional()
    .or(z.literal("")),
});

export type PublishArtifactInput = z.input<typeof publishArtifactSchema>;
export type ParsedPublishArtifactInput = z.output<typeof publishArtifactSchema>;
export type UpdateArtifactInput = z.infer<typeof updateArtifactSchema>;
export type ListArtifactsQuery = z.input<typeof listArtifactsQuerySchema>;
export type CreateProjectInput = z.input<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type GrantPermissionInput = z.infer<typeof grantPermissionSchema>;
export type CreateCommentInput = z.input<typeof createCommentSchema>;
export type UpdateCommentInput = z.infer<typeof updateCommentSchema>;
export type RecordAnalyticsEventInput = z.input<typeof recordAnalyticsEventSchema>;
export type InstantiateTemplateInput = z.input<typeof instantiateTemplateSchema>;
export type CreateApiKeyInput = z.input<typeof createApiKeySchema>;
