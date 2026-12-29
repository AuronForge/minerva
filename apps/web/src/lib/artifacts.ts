import crypto from "node:crypto";
import {
  bumpSemVer,
  compareSemVer,
  getExtension,
  grantPermissionSchema,
  guessMimeType,
  listArtifactsQuerySchema,
  normalizeSlug,
  publishArtifactSchema,
  sanitizeArtifactPath,
  updateArtifactSchema,
  type AccessRole,
  type ArtifactDetail,
  type ArtifactRecord,
  type ArtifactSection,
  type ArtifactType,
  type ArtifactVersion,
  type GrantPermissionInput,
  type ListArtifactsQuery,
  type ParsedPublishArtifactInput,
  type PermissionEntry,
  type PublicArtifactSummary,
  type PublishArtifactInput,
  type PublishArtifactResult,
  type QualityReport,
  type SessionUser,
  type UpdateArtifactInput,
} from "@minerva/shared";
import { resolveHighestPermissionRole } from "./auth";
import { getConfig } from "./config";
import { getDb } from "./db";
import { buildArtifactSubdomainUrl } from "./domains";
import { sendPermissionInviteEmail, sendVersionPublishedEmail } from "./email";
import { analyzeArtifactQuality } from "./quality";
import { extractHtmlSections, extractMarkdownSections } from "./sections";
import { deleteArtifactStorage, readVersionFile, saveVersionFiles, type PreparedFile } from "./storage";

export function toPublicSummary(
  record: ArtifactRecord,
  options: {
    baseUrl?: string;
    projectSlug?: string | null;
    projectName?: string | null;
    projectClientName?: string | null;
    projectClientLogoUrl?: string | null;
    projectBrandColor?: string | null;
    projectCustomDomain?: string | null;
    myRole?: AccessRole | null;
  } = {}
): PublicArtifactSummary {
  const cfg = getConfig();
  const baseUrl = (options.baseUrl || cfg.baseUrl).replace(/\/+$/, "");
  const hasDraftPending =
    record.publishedVersion === null ||
    compareSemVer(record.latestVersion, record.publishedVersion) > 0;

  return {
    id: record.id,
    projectId: record.projectId,
    projectSlug: options.projectSlug ?? null,
    projectName: options.projectName ?? null,
    projectClientName: options.projectClientName ?? null,
    projectClientLogoUrl: options.projectClientLogoUrl ?? null,
    projectBrandColor: options.projectBrandColor ?? null,
    projectCustomDomain: options.projectCustomDomain ?? null,
    ownerEmail: record.ownerEmail,
    slug: record.slug,
    title: record.title,
    description: record.description,
    type: record.type,
    accessMode: record.accessMode,
    labels: record.labels,
    publishedVersion: record.publishedVersion,
    latestVersion: record.latestVersion,
    hasDraftPending,
    allowMcpRead: record.allowMcpRead,
    viewCount: record.viewCount,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    url: `${baseUrl}/artifacts/${record.id}`,
    subdomainUrl: buildArtifactSubdomainUrl(
      record.slug,
      options.projectSlug,
      options.projectCustomDomain,
      baseUrl,
      cfg.baseDomain
    ),
    myRole: options.myRole ?? null,
  };
}

export async function resolveArtifactRole(
  record: ArtifactRecord,
  user: SessionUser | null
): Promise<AccessRole | null> {
  if (user) {
    if (user.isAdmin || user.email.toLowerCase() === record.ownerEmail.toLowerCase()) {
      return "owner";
    }
    const db = await getDb();
    const directPerms = await db.listArtifactPermissions(record.id);
    const directRole = resolveHighestPermissionRole(user.email, directPerms);
    if (directRole === "editor") return "editor";

    let inheritedRole: "viewer" | "editor" | null = null;
    if (record.projectId) {
      const proj = await db.getProjectById(record.projectId);
      if (proj && proj.ownerEmail.toLowerCase() === user.email.toLowerCase()) {
        return "owner";
      }
      const projPerms = await db.listProjectPermissions(record.projectId);
      inheritedRole = resolveHighestPermissionRole(user.email, projPerms);
    }

    if (inheritedRole === "editor") return "editor";
    if (directRole === "viewer" || inheritedRole === "viewer") return "viewer";
  }

  if (record.accessMode === "public" || record.accessMode === "unlisted") {
    return "viewer";
  }

  return null;
}

export function canPublishVersion(
  artifact: ArtifactRecord,
  version: ArtifactVersion,
  user: SessionUser | null,
  role: AccessRole | null
): boolean {
  if (!user || !role) return false;
  if (role === "owner") return true;
  if (role === "editor" && version.createdByEmail.toLowerCase() === user.email.toLowerCase()) {
    return true;
  }
  return false;
}

function generateSlug(title: string): string {
  const base = normalizeSlug(title).slice(0, 42) || "artifact";
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base}-${suffix}`;
}

function wrapHtmlIfFragment(html: string, title: string, extraHead: string, extraBody: string): string {
  const hasHtmlTag = /<html[\s>]/i.test(html) || /<!doctype\s+html/i.test(html);
  if (!hasHtmlTag) {
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title.replace(/[<>&"]/g, "")}</title>
  ${extraHead}
</head>
<body>
${html}
${extraBody}
</body>
</html>`;
  }

  let output = html;
  if (extraHead) {
    output = /<\/head>/i.test(output)
      ? output.replace(/<\/head>/i, `${extraHead}\n</head>`)
      : `${extraHead}\n${output}`;
  }
  if (extraBody) {
    output = /<\/body>/i.test(output)
      ? output.replace(/<\/body>/i, `${extraBody}\n</body>`)
      : `${output}\n${extraBody}`;
  }
  return output;
}

function inferType(input: ParsedPublishArtifactInput, filePaths: string[]): ArtifactType {
  if (input.type) return input.type;
  if (input.css || input.js) return "html";
  const entry = input.entryFile ? sanitizeArtifactPath(input.entryFile) : null;
  if (entry) {
    const ext = getExtension(entry);
    if (ext === ".md" || ext === ".markdown") return "markdown";
    if (ext === ".html" || ext === ".htm") return "html";
    if (ext === ".mmd" || ext === ".mermaid") return "mermaid";
    if (ext === ".csv" || ext === ".tsv" || ext === ".json") return "data";
  }
  if (filePaths.some((p) => /\.(html|htm)$/i.test(p))) return "html";
  if (filePaths.some((p) => /\.(md|markdown)$/i.test(p))) return "markdown";
  if (filePaths.some((p) => /\.(mmd|mermaid)$/i.test(p))) return "mermaid";
  if (filePaths.some((p) => /\.(csv|tsv|json)$/i.test(p))) return "data";
  if (typeof input.content === "string") {
    const trimmed = input.content.trim();
    if (/^<!doctype\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed) || /^<(div|section|main|canvas|svg|style|script)[\s>]/i.test(trimmed)) {
      return "html";
    }
    if (/^(flowchart|graph|sequenceDiagram|classDiagram|stateDiagram|erDiagram|gantt|pie|mindmap|timeline)\b/i.test(trimmed)) {
      return "mermaid";
    }
    return "markdown";
  }
  return "html";
}

function resolveEntryFile(
  explicitEntry: string | undefined,
  type: ArtifactType,
  filePaths: string[]
): string {
  if (explicitEntry) {
    const safe = sanitizeArtifactPath(explicitEntry);
    if (!filePaths.includes(safe)) {
      throw new Error(`Arquivo principal "${safe}" não encontrado no pacote.`);
    }
    return safe;
  }

  if (type === "html") {
    return (
      filePaths.find((p) => p.toLowerCase() === "index.html") ||
      filePaths.find((p) => p.toLowerCase().endsWith("/index.html")) ||
      filePaths.find((p) => /\.(html|htm)$/i.test(p)) ||
      filePaths[0]
    );
  }
  if (type === "mermaid") {
    return filePaths.find((p) => /\.(mmd|mermaid)$/i.test(p)) || filePaths[0];
  }
  if (type === "data") {
    return filePaths.find((p) => /\.(csv|tsv|json)$/i.test(p)) || filePaths[0];
  }
  return (
    filePaths.find((p) => p.toLowerCase() === "readme.md") ||
    filePaths.find((p) => p.toLowerCase() === "index.md") ||
    filePaths.find((p) => /\.(md|markdown)$/i.test(p)) ||
    filePaths[0]
  );
}

function buildPreparedFiles(input: ParsedPublishArtifactInput): {
  files: PreparedFile[];
  type: ArtifactType;
  entryFile: string;
  sections: ArtifactSection[];
  quality: QualityReport;
} {
  const config = getConfig();
  const prepared: PreparedFile[] = [];

  if (input.files && input.files.length > 0) {
    const seen = new Set<string>();
    for (const f of input.files) {
      const safePath = sanitizeArtifactPath(f.path);
      if (seen.has(safePath)) continue;
      seen.add(safePath);

      const buffer =
        f.encoding === "base64" ? Buffer.from(f.content, "base64") : Buffer.from(f.content, "utf-8");
      if (buffer.byteLength > config.maxFileBytes) {
        throw new Error(
          `Arquivo "${safePath}" excede o limite de ${Math.round(config.maxFileBytes / 1024 / 1024)} MB.`
        );
      }
      prepared.push({
        path: safePath,
        buffer,
        mimeType: f.mimeType || guessMimeType(safePath),
      });
    }
  } else if (typeof input.content === "string") {
    const type = inferType(input, []);
    if (type === "markdown") {
      const mdPath = input.entryFile ? sanitizeArtifactPath(input.entryFile) : "index.md";
      prepared.push({
        path: mdPath,
        buffer: Buffer.from(input.content, "utf-8"),
        mimeType: "text/markdown; charset=utf-8",
      });
    } else if (type === "mermaid") {
      const mmdPath = input.entryFile ? sanitizeArtifactPath(input.entryFile) : "diagram.mmd";
      prepared.push({
        path: mmdPath,
        buffer: Buffer.from(input.content, "utf-8"),
        mimeType: "text/vnd.mermaid; charset=utf-8",
      });
    } else if (type === "data") {
      const dataPath = input.entryFile ? sanitizeArtifactPath(input.entryFile) : "data.json";
      prepared.push({
        path: dataPath,
        buffer: Buffer.from(input.content, "utf-8"),
        mimeType: guessMimeType(dataPath),
      });
    } else {
      let extraHead = "";
      let extraBody = "";
      if (input.css?.trim()) {
        prepared.push({
          path: "styles.css",
          buffer: Buffer.from(input.css, "utf-8"),
          mimeType: "text/css; charset=utf-8",
        });
        extraHead = `<link rel="stylesheet" href="./styles.css" />`;
      }
      if (input.js?.trim()) {
        prepared.push({
          path: "script.js",
          buffer: Buffer.from(input.js, "utf-8"),
          mimeType: "application/javascript; charset=utf-8",
        });
        extraBody = `<script src="./script.js"></script>`;
      }
      const htmlContent = wrapHtmlIfFragment(input.content, input.title, extraHead, extraBody);
      prepared.push({
        path: "index.html",
        buffer: Buffer.from(htmlContent, "utf-8"),
        mimeType: "text/html; charset=utf-8",
      });
    }
  }

  if (prepared.length === 0) {
    throw new Error("Pelo menos um arquivo é necessário.");
  }

  const totalBytes = prepared.reduce((acc, f) => acc + f.buffer.byteLength, 0);
  if (totalBytes > config.maxBundleBytes) {
    throw new Error(
      `Pacote excede o limite total de ${Math.round(config.maxBundleBytes / 1024 / 1024)} MB.`
    );
  }

  const filePaths = prepared.map((f) => f.path);
  const type = inferType(input, filePaths);
  const entryFile = resolveEntryFile(input.entryFile, type, filePaths);

  const entryBuf = prepared.find((f) => f.path === entryFile)?.buffer;
  const entryText = entryBuf ? entryBuf.toString("utf-8") : "";
  const sections =
    type === "markdown"
      ? extractMarkdownSections(entryText)
      : type === "html"
        ? extractHtmlSections(entryText)
        : [];
  const quality = analyzeArtifactQuality(prepared, type, entryFile, sections);

  return { files: prepared, type, entryFile, sections, quality };
}

export async function publishArtifact(
  rawInput: PublishArtifactInput,
  actor: SessionUser,
  options: { baseUrl?: string; forceDraft?: boolean } = {}
): Promise<PublishArtifactResult> {
  const input = publishArtifactSchema.parse(rawInput);
  const db = await getDb();
  const baseUrl = (options.baseUrl || getConfig().baseUrl).replace(/\/+$/, "");

  const { files, type, entryFile, sections, quality } = buildPreparedFiles(input);
  const now = new Date().toISOString();
  const cleanLabels = Array.from(
    new Set(input.labels.map((l) => l.trim().toLowerCase()).filter(Boolean))
  );

  // Resolve project if projectSlug provided
  let resolvedProjectId: string | null | undefined = undefined;
  let projectSlug: string | null = null;
  let projectName: string | null = null;
  if (input.projectSlug !== undefined) {
    if (input.projectSlug === null) {
      resolvedProjectId = null;
    } else {
      const proj = await db.getProjectBySlug(input.projectSlug);
      if (!proj) {
        throw new Error(`Projeto "${input.projectSlug}" não encontrado.`);
      }
      resolvedProjectId = proj.id;
      projectSlug = proj.slug;
      projectName = proj.name;
    }
  }

  const existing = input.slug ? await getArtifactRecord(input.slug) : null;
  if (existing && !input.allowUpdate) {
    throw new Error(`Slug "${input.slug}" já existe.`);
  }

  let artifact: ArtifactRecord;
  let versionStr: string;
  let isNewVersion = false;
  let desiredStatus = options.forceDraft ? "draft" : input.status;

  if (existing) {
    const role = await resolveArtifactRole(existing, actor);
    if (role !== "owner" && role !== "editor") {
      throw new Error("Você não tem permissão de Editor para gerar uma nova versão deste artefato.");
    }
    // Editors always create new versions as draft first for curation (owner or creator can then publish)
    if (role === "editor") {
      desiredStatus = "draft";
    }

    isNewVersion = true;
    versionStr = input.version || bumpSemVer(existing.latestVersion, input.bump);

    const existingSameVer = await db.getVersion(existing.id, versionStr);
    if (existingSameVer) {
      throw new Error(`A versão ${versionStr} já existe neste artefato. Escolha uma versão superior.`);
    }

    const nextLatest =
      compareSemVer(versionStr, existing.latestVersion) > 0 ? versionStr : existing.latestVersion;
    const nextPublished =
      desiredStatus === "published" ? versionStr : existing.publishedVersion;

    const updated = await db.updateArtifact(existing.slug, {
      title: input.title,
      description: input.description !== undefined ? input.description : existing.description,
      projectId: resolvedProjectId !== undefined ? resolvedProjectId : existing.projectId,
      accessMode: role === "owner" ? (input.accessMode ?? existing.accessMode) : existing.accessMode,
      labels: cleanLabels.length > 0 ? cleanLabels : existing.labels,
      publishedVersion: nextPublished,
      latestVersion: nextLatest,
      allowMcpRead:
        role === "owner" && input.allowMcpRead !== undefined
          ? input.allowMcpRead
          : existing.allowMcpRead,
      updatedAt: now,
    });
    if (!updated) throw new Error("Falha ao atualizar artefato.");
    artifact = updated;
  } else {
    if (!actor.isAdmin) {
      // Allow any authenticated user to create their own artifact (they become owner)
    }
    const slug = input.slug || generateSlug(input.title);
    const id = crypto.randomUUID();
    versionStr = input.version || "1.0.0";

    artifact = await db.createArtifact({
      id,
      projectId: resolvedProjectId ?? null,
      ownerEmail: actor.email.toLowerCase(),
      slug,
      title: input.title,
      description: input.description ?? null,
      type,
      accessMode: input.accessMode,
      labels: cleanLabels,
      publishedVersion: desiredStatus === "published" ? versionStr : null,
      latestVersion: versionStr,
      allowMcpRead: input.allowMcpRead ?? false,
      createdAt: now,
      updatedAt: now,
    });
  }

  if (artifact.projectId && !projectSlug) {
    const p = await db.getProjectById(artifact.projectId);
    projectSlug = p?.slug ?? null;
    projectName = p?.name ?? null;
  }

  const { storedFiles, totalBytes } = await saveVersionFiles(artifact.id, versionStr, files);
  const version: ArtifactVersion = {
    id: crypto.randomUUID(),
    artifactId: artifact.id,
    version: versionStr,
    status: desiredStatus,
    entryFile,
    changelog: input.changelog ?? (isNewVersion ? `Versão ${versionStr}` : "Versão inicial"),
    sections,
    quality,
    totalBytes,
    fileCount: storedFiles.length,
    files: storedFiles,
    createdByEmail: actor.email.toLowerCase(),
    publishedByEmail: desiredStatus === "published" ? actor.email.toLowerCase() : null,
    publishedAt: desiredStatus === "published" ? now : null,
    createdAt: now,
  };

  await db.createVersion(version);

  const summary = toPublicSummary(artifact, {
    baseUrl,
    projectSlug,
    projectName,
    myRole: await resolveArtifactRole(artifact, actor),
  });

  return {
    artifact: summary,
    version,
    url: `${baseUrl}/artifacts/${artifact.id}`,
    versionUrl: `${baseUrl}/artifacts/${artifact.id}?v=${versionStr}`,
    dashboardUrl: `${baseUrl}/`,
    isNewVersion,
  };
}

export async function approveAndPublishVersion(
  idOrSlug: string,
  versionStr: string,
  actor: SessionUser,
  baseUrlOverride?: string
): Promise<{ artifact: PublicArtifactSummary; version: ArtifactVersion }> {
  const db = await getDb();
  const artifact = await getArtifactRecord(idOrSlug);
  if (!artifact) throw new Error("Artefato não encontrado.");

  const version = await db.getVersion(artifact.id, versionStr);
  if (!version) throw new Error(`Versão ${versionStr} não encontrada.`);

  const role = await resolveArtifactRole(artifact, actor);
  if (!canPublishVersion(artifact, version, actor, role)) {
    throw new Error("Apenas o criador desta versão ou o dono do artefato podem publicá-la.");
  }

  const now = new Date().toISOString();
  const publishedVer = await db.markVersionPublished(artifact.id, versionStr, actor.email, now);
  if (!publishedVer) throw new Error("Falha ao publicar versão.");

  const updated = await db.updateArtifact(artifact.slug, {
    publishedVersion: versionStr,
    updatedAt: now,
  });
  if (!updated) throw new Error("Falha ao atualizar versão publicada do artefato.");

  const proj = updated.projectId ? await db.getProjectById(updated.projectId) : null;
  const directPerms = await db.listArtifactPermissions(updated.id);
  const projPerms = updated.projectId ? await db.listProjectPermissions(updated.projectId) : [];
  const baseUrl = (baseUrlOverride || getConfig().baseUrl).replace(/\/+$/, "");

  await sendVersionPublishedEmail({
    recipients: [
      updated.ownerEmail,
      ...directPerms.map((p) => p.emailOrDomain),
      ...projPerms.map((p) => p.emailOrDomain),
    ],
    artifactTitle: updated.title,
    artifactUrl: `${baseUrl}/artifacts/${updated.id}?v=${versionStr}`,
    version: versionStr,
    changelog: publishedVer.changelog,
    publishedBy: actor.email,
  });

  return {
    artifact: toPublicSummary(updated, {
      baseUrl: baseUrlOverride,
      projectSlug: proj?.slug ?? null,
      projectName: proj?.name ?? null,
      projectClientName: proj?.clientName ?? null,
      projectClientLogoUrl: proj?.clientLogoUrl ?? null,
      projectBrandColor: proj?.brandColor ?? null,
      projectCustomDomain: proj?.customDomain ?? null,
      myRole: role,
    }),
    version: publishedVer,
  };
}

export async function listArtifactsForUser(
  rawQuery: ListArtifactsQuery,
  user: SessionUser | null,
  options: { baseUrl?: string } = {}
): Promise<{ items: PublicArtifactSummary[]; total: number }> {
  const query = listArtifactsQuerySchema.parse(rawQuery);
  const db = await getDb();

  let projectIdFilter: string | undefined = undefined;
  if (query.projectSlug) {
    const p = await db.getProjectBySlug(query.projectSlug);
    if (!p) return { items: [], total: 0 };
    projectIdFilter = p.id;
  }

  const allProjects = await db.listProjects();
  const projectById = new Map(allProjects.map((p) => [p.id, p]));

  const records = await db.listArtifacts({
    search: query.search,
    type: query.type,
    accessMode: query.accessMode,
    projectId: projectIdFilter,
    label: query.label,
  });

  const visible: PublicArtifactSummary[] = [];
  for (const record of records) {
    let role: AccessRole | null = null;
    if (user) {
      role = await resolveArtifactRole(record, user);
    } else if (record.accessMode === "public") {
      role = "viewer";
    }

    if (!role) continue;
    // Unauthenticated or pure viewers on gallery only see public/shared artifacts that have a published version
    if (!user && record.accessMode !== "public") continue;
    if (role === "viewer" && record.publishedVersion === null) continue;
    if (role === "viewer" && record.accessMode === "unlisted" && !user) continue;

    // Status filter
    if (query.status === "published" && record.publishedVersion === null) continue;
    if (
      query.status === "draft" &&
      record.publishedVersion !== null &&
      compareSemVer(record.latestVersion, record.publishedVersion) <= 0
    ) {
      continue;
    }

    const proj = record.projectId ? projectById.get(record.projectId) : null;
    visible.push(
      toPublicSummary(record, {
        baseUrl: options.baseUrl,
        projectSlug: proj?.slug ?? null,
        projectName: proj?.name ?? null,
        projectClientName: proj?.clientName ?? null,
        projectClientLogoUrl: proj?.clientLogoUrl ?? null,
        projectBrandColor: proj?.brandColor ?? null,
        projectCustomDomain: proj?.customDomain ?? null,
        myRole: role,
      })
    );
  }

  const total = visible.length;
  const sliced = visible.slice(query.offset, query.offset + query.limit);
  return { items: sliced, total };
}

export async function getArtifactRecord(idOrSlug: string): Promise<ArtifactRecord | null> {
  const db = await getDb();
  const byId = await db.getArtifactById(idOrSlug);
  if (byId) return byId;
  return db.getArtifactBySlug(idOrSlug);
}

export async function getArtifactDetailForUser(
  idOrSlug: string,
  user: SessionUser | null,
  baseUrlOverride?: string
): Promise<{ detail: ArtifactDetail; role: AccessRole } | null> {
  const db = await getDb();
  const record = await getArtifactRecord(idOrSlug);
  if (!record) return null;

  const role = await resolveArtifactRole(record, user);
  if (!role) return null;

  const allVersions = await db.listVersions(record.id);
  const visibleVersions =
    role === "viewer" ? allVersions.filter((v) => v.status === "published") : allVersions;

  const proj = record.projectId ? await db.getProjectById(record.projectId) : null;
  const directPerms = role === "owner" ? await db.listArtifactPermissions(record.id) : undefined;
  const inheritedPerms =
    role === "owner" && record.projectId
      ? await db.listProjectPermissions(record.projectId)
      : undefined;

  return {
    role,
    detail: {
      ...toPublicSummary(record, {
        baseUrl: baseUrlOverride,
        projectSlug: proj?.slug ?? null,
        projectName: proj?.name ?? null,
        projectClientName: proj?.clientName ?? null,
        projectClientLogoUrl: proj?.clientLogoUrl ?? null,
        projectBrandColor: proj?.brandColor ?? null,
        projectCustomDomain: proj?.customDomain ?? null,
        myRole: role,
      }),
      versions: visibleVersions,
      permissions: directPerms,
      inheritedPermissions: inheritedPerms,
    },
  };
}

export async function updateArtifactMetadata(
  idOrSlug: string,
  rawPatch: UpdateArtifactInput,
  actor: SessionUser,
  baseUrlOverride?: string
): Promise<PublicArtifactSummary | null> {
  const db = await getDb();
  const existing = await getArtifactRecord(idOrSlug);
  if (!existing) return null;

  const role = await resolveArtifactRole(existing, actor);
  if (role !== "owner" && role !== "editor") {
    throw new Error("Sem permissão para editar este artefato.");
  }

  const patch = updateArtifactSchema.parse(rawPatch);

  // Only owner can change accessMode, projectId, or allowMcpRead
  if (role !== "owner" && (patch.accessMode !== undefined || patch.allowMcpRead !== undefined || patch.projectSlug !== undefined)) {
    throw new Error("Apenas o dono do artefato pode alterar modo de acesso, projeto ou leitura via MCP.");
  }

  let projectId: string | null | undefined = undefined;
  if (patch.projectSlug !== undefined) {
    if (patch.projectSlug === null) {
      projectId = null;
    } else {
      const p = await db.getProjectBySlug(patch.projectSlug);
      if (!p) throw new Error(`Projeto "${patch.projectSlug}" não encontrado.`);
      projectId = p.id;
    }
  }

  const updated = await db.updateArtifact(existing.slug, {
    title: patch.title,
    description: patch.description,
    projectId,
    accessMode: patch.accessMode,
    labels: patch.labels?.map((l) => l.trim().toLowerCase()).filter(Boolean),
    allowMcpRead: patch.allowMcpRead,
    updatedAt: new Date().toISOString(),
  });
  if (!updated) return null;

  const proj = updated.projectId ? await db.getProjectById(updated.projectId) : null;
  return toPublicSummary(updated, {
    baseUrl: baseUrlOverride,
    projectSlug: proj?.slug ?? null,
    projectName: proj?.name ?? null,
    myRole: role,
  });
}

export async function deleteArtifactBySlug(idOrSlug: string, actor: SessionUser): Promise<boolean> {
  const db = await getDb();
  const existing = await getArtifactRecord(idOrSlug);
  if (!existing) return false;
  const role = await resolveArtifactRole(existing, actor);
  if (role !== "owner") {
    throw new Error("Apenas o dono do artefato pode excluí-lo.");
  }
  const deleted = await db.deleteArtifact(existing.slug);
  if (deleted) {
    await deleteArtifactStorage(existing.id);
  }
  return deleted;
}

export async function grantArtifactPermission(
  idOrSlug: string,
  rawInput: GrantPermissionInput,
  actor: SessionUser
): Promise<PermissionEntry> {
  const db = await getDb();
  const existing = await getArtifactRecord(idOrSlug);
  if (!existing) throw new Error("Artefato não encontrado.");
  const role = await resolveArtifactRole(existing, actor);
  if (role !== "owner") {
    throw new Error("Apenas o dono do artefato pode conceder permissões.");
  }
  const input = grantPermissionSchema.parse(rawInput);
  const entry = await db.upsertArtifactPermission(existing.id, {
    id: crypto.randomUUID(),
    emailOrDomain: input.emailOrDomain,
    role: input.role,
    createdAt: new Date().toISOString(),
  });

  await sendPermissionInviteEmail({
    toEmail: entry.emailOrDomain,
    targetTitle: existing.title,
    targetKind: "artefato",
    targetUrl: `${getConfig().baseUrl}/artifacts/${existing.id}`,
    role: entry.role,
    invitedBy: actor.email,
  });

  return entry;
}

export async function revokeArtifactPermission(
  idOrSlug: string,
  emailOrDomain: string,
  actor: SessionUser
): Promise<boolean> {
  const db = await getDb();
  const existing = await getArtifactRecord(idOrSlug);
  if (!existing) throw new Error("Artefato não encontrado.");
  const role = await resolveArtifactRole(existing, actor);
  if (role !== "owner") {
    throw new Error("Apenas o dono do artefato pode remover permissões.");
  }
  return db.deleteArtifactPermission(existing.id, emailOrDomain);
}

export async function recordArtifactView(idOrSlug: string): Promise<void> {
  const db = await getDb();
  const existing = await getArtifactRecord(idOrSlug);
  if (!existing) return;
  await db.incrementViewCount(existing.slug);
}

export async function getArtifactFileBuffer(
  idOrSlug: string,
  versionStr: string,
  relativePath?: string
): Promise<{ buffer: Buffer; mimeType: string; safePath: string } | null> {
  const db = await getDb();
  const record = await getArtifactRecord(idOrSlug);
  if (!record) return null;

  const version = await db.getVersion(record.id, versionStr);
  if (!version) return null;

  const targetPath = relativePath && relativePath.trim() ? relativePath : version.entryFile;
  return readVersionFile(record.id, version.version, targetPath);
}

/**
 * Strictly opt-in content reader for MCP clients (US-17).
 * Refuses to read unless `allowMcpRead === true` on the artifact.
 */
export async function readArtifactContentForMcp(
  idOrSlug: string,
  actor: SessionUser,
  requestedVersion?: string
): Promise<{
  slug: string;
  title: string;
  version: string;
  status: string;
  entryFile: string;
  files: Array<{ path: string; mimeType: string; content: string }>;
}> {
  const db = await getDb();
  const record = await getArtifactRecord(idOrSlug);
  if (!record) {
    throw new Error(`Artefato "${idOrSlug}" não encontrado.`);
  }

  const role = await resolveArtifactRole(record, actor);
  if (!role) {
    throw new Error(`Sem permissão para acessar "${idOrSlug}".`);
  }

  if (!record.allowMcpRead) {
    throw new Error(
      `Leitura via MCP não está habilitada para "${idOrSlug}". Ative "Permitir leitura via MCP" nas configurações deste artefato no Minerva.`
    );
  }

  const targetVerStr = requestedVersion || record.latestVersion;
  const version = await db.getVersion(record.id, targetVerStr);
  if (!version) {
    throw new Error(`Versão "${targetVerStr}" não encontrada em "${idOrSlug}".`);
  }

  const textFiles: Array<{ path: string; mimeType: string; content: string }> = [];
  for (const f of version.files) {
    const isText =
      f.mimeType.startsWith("text/") ||
      f.mimeType.includes("javascript") ||
      f.mimeType.includes("json") ||
      f.mimeType.includes("xml") ||
      f.mimeType.includes("svg");
    if (!isText) continue;
    const buf = await readVersionFile(record.id, version.version, f.path);
    if (buf) {
      textFiles.push({
        path: f.path,
        mimeType: f.mimeType,
        content: buf.buffer.toString("utf-8"),
      });
    }
  }

  return {
    slug: record.slug,
    title: record.title,
    version: version.version,
    status: version.status,
    entryFile: version.entryFile,
    files: textFiles,
  };
}
