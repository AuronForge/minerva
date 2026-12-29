import crypto from "node:crypto";
import {
  createProjectSchema,
  grantPermissionSchema,
  normalizeSlug,
  updateProjectSchema,
  type AccessRole,
  type CreateProjectInput,
  type GrantPermissionInput,
  type PermissionEntry,
  type ProjectDetail,
  type ProjectRecord,
  type ProjectSummary,
  type SessionUser,
  type UpdateProjectInput,
} from "@minerva/shared";
import { resolveHighestPermissionRole } from "./auth";
import { getConfig } from "./config";
import { getDb } from "./db";
import { buildProjectSubdomainUrl } from "./domains";
import { sendPermissionInviteEmail } from "./email";
import { toPublicSummary } from "./artifacts";

export async function resolveProjectRole(
  project: ProjectRecord,
  user: SessionUser | null
): Promise<AccessRole | null> {
  if (!user) return null;
  if (user.isAdmin || user.email.toLowerCase() === project.ownerEmail.toLowerCase()) {
    return "owner";
  }
  const db = await getDb();
  const perms = await db.listProjectPermissions(project.id);
  return resolveHighestPermissionRole(user.email, perms);
}

export async function createProject(
  rawInput: CreateProjectInput,
  actor: SessionUser,
  baseUrlOverride?: string
): Promise<ProjectSummary> {
  const input = createProjectSchema.parse(rawInput);
  const db = await getDb();
  const baseUrl = (baseUrlOverride || getConfig().baseUrl).replace(/\/+$/, "");

  const baseSlug = input.slug || normalizeSlug(input.name) || `projeto-${crypto.randomBytes(3).toString("hex")}`;
  const existing = await db.getProjectBySlug(baseSlug);
  const slug = existing ? `${baseSlug}-${crypto.randomBytes(2).toString("hex")}` : baseSlug;

  const now = new Date().toISOString();
  const cfg = getConfig();
  const record = await db.createProject({
    id: crypto.randomUUID(),
    slug,
    name: input.name.trim(),
    description: input.description?.trim() || null,
    clientName: input.clientName?.trim() || null,
    clientLogoUrl: input.clientLogoUrl?.trim() || null,
    brandColor: input.brandColor?.trim() || null,
    customDomain: input.customDomain?.trim().toLowerCase() || null,
    ownerEmail: actor.email.toLowerCase(),
    createdAt: now,
    updatedAt: now,
  });

  return {
    ...record,
    artifactCount: 0,
    url: `${baseUrl}/projects/${record.slug}`,
    subdomainUrl: buildProjectSubdomainUrl(record.slug, record.customDomain, baseUrl, cfg.baseDomain),
  };
}

export async function listProjectsForUser(
  user: SessionUser | null,
  baseUrlOverride?: string
): Promise<ProjectSummary[]> {
  const db = await getDb();
  const baseUrl = (baseUrlOverride || getConfig().baseUrl).replace(/\/+$/, "");
  const projects = await db.listProjects();
  const allArtifacts = await db.listArtifacts({});

  const visible: ProjectSummary[] = [];
  for (const project of projects) {
    const projectArtifacts = allArtifacts.filter((a) => a.projectId === project.id);
    const role = await resolveProjectRole(project, user);
    const hasPublicArtifact = projectArtifacts.some(
      (a) => a.accessMode === "public" && a.publishedVersion !== null
    );

    if (role || hasPublicArtifact) {
      visible.push({
        ...project,
        artifactCount: role
          ? projectArtifacts.length
          : projectArtifacts.filter((a) => a.accessMode === "public" && a.publishedVersion !== null).length,
        url: `${baseUrl}/projects/${project.slug}`,
        subdomainUrl: buildProjectSubdomainUrl(
          project.slug,
          project.customDomain,
          baseUrl,
          getConfig().baseDomain
        ),
      });
    }
  }
  return visible;
}

export async function getProjectDetailForUser(
  slug: string,
  user: SessionUser | null,
  baseUrlOverride?: string
): Promise<{ detail: ProjectDetail; role: AccessRole | null } | null> {
  const db = await getDb();
  const project = await db.getProjectBySlug(slug);
  if (!project) return null;

  const baseUrl = (baseUrlOverride || getConfig().baseUrl).replace(/\/+$/, "");
  const role = await resolveProjectRole(project, user);
  const permissions = await db.listProjectPermissions(project.id);
  const projectArtifacts = await db.listArtifacts({ projectId: project.id });

  const visibleArtifacts = [];
  for (const art of projectArtifacts) {
    const artPerms = await db.listArtifactPermissions(art.id);
    let artRole: AccessRole | null = role;
    if (user && (user.isAdmin || user.email.toLowerCase() === art.ownerEmail.toLowerCase())) {
      artRole = "owner";
    } else if (user) {
      const direct = resolveHighestPermissionRole(user.email, artPerms);
      if (direct === "editor") artRole = "editor";
      else if (!artRole && direct) artRole = direct;
    }

    if (!artRole && (art.accessMode === "public" || art.accessMode === "unlisted")) {
      artRole = "viewer";
    }

    if (!artRole) continue;
    // Viewers only see artifacts that have a published version
    if (artRole === "viewer" && !art.publishedVersion) continue;

    visibleArtifacts.push(
      toPublicSummary(art, {
        baseUrl,
        projectSlug: project.slug,
        projectName: project.name,
        projectClientName: project.clientName,
        projectClientLogoUrl: project.clientLogoUrl,
        projectBrandColor: project.brandColor,
        projectCustomDomain: project.customDomain,
        myRole: artRole,
      })
    );
  }

  return {
    role,
    detail: {
      ...project,
      artifactCount: visibleArtifacts.length,
      url: `${baseUrl}/projects/${project.slug}`,
      subdomainUrl: buildProjectSubdomainUrl(
        project.slug,
        project.customDomain,
        baseUrl,
        getConfig().baseDomain
      ),
      permissions: role === "owner" ? permissions : [],
      artifacts: visibleArtifacts,
    },
  };
}

export async function updateProjectBySlug(
  slug: string,
  rawPatch: UpdateProjectInput,
  actor: SessionUser,
  baseUrlOverride?: string
): Promise<ProjectSummary | null> {
  const db = await getDb();
  const project = await db.getProjectBySlug(slug);
  if (!project) return null;
  const role = await resolveProjectRole(project, actor);
  if (role !== "owner") {
    throw new Error("Apenas o dono do projeto pode alterá-lo.");
  }

  const patch = updateProjectSchema.parse(rawPatch);
  const updated = await db.updateProject(slug, {
    name: patch.name,
    description: patch.description,
    clientName: patch.clientName,
    clientLogoUrl: patch.clientLogoUrl === "" ? null : patch.clientLogoUrl,
    brandColor: patch.brandColor === "" ? null : patch.brandColor,
    customDomain: patch.customDomain === "" ? null : patch.customDomain,
    updatedAt: new Date().toISOString(),
  });
  if (!updated) return null;
  const artifacts = await db.listArtifacts({ projectId: updated.id });
  const baseUrl = (baseUrlOverride || getConfig().baseUrl).replace(/\/+$/, "");
  return {
    ...updated,
    artifactCount: artifacts.length,
    url: `${baseUrl}/projects/${updated.slug}`,
    subdomainUrl: buildProjectSubdomainUrl(
      updated.slug,
      updated.customDomain,
      baseUrl,
      getConfig().baseDomain
    ),
  };
}

export async function deleteProjectBySlug(slug: string, actor: SessionUser): Promise<boolean> {
  const db = await getDb();
  const project = await db.getProjectBySlug(slug);
  if (!project) return false;
  const role = await resolveProjectRole(project, actor);
  if (role !== "owner") {
    throw new Error("Apenas o dono do projeto pode excluí-lo.");
  }
  return db.deleteProject(slug);
}

export async function grantProjectPermission(
  slug: string,
  rawInput: GrantPermissionInput,
  actor: SessionUser
): Promise<PermissionEntry> {
  const db = await getDb();
  const project = await db.getProjectBySlug(slug);
  if (!project) throw new Error("Projeto não encontrado.");
  const role = await resolveProjectRole(project, actor);
  if (role !== "owner") {
    throw new Error("Apenas o dono do projeto pode gerenciar permissões.");
  }

  const input = grantPermissionSchema.parse(rawInput);
  const entry = await db.upsertProjectPermission(project.id, {
    id: crypto.randomUUID(),
    emailOrDomain: input.emailOrDomain,
    role: input.role,
    createdAt: new Date().toISOString(),
  });

  await sendPermissionInviteEmail({
    toEmail: entry.emailOrDomain,
    targetTitle: project.name,
    targetKind: "projeto",
    targetUrl: `${getConfig().baseUrl}/projects/${project.slug}`,
    role: entry.role,
    invitedBy: actor.email,
  });

  return entry;
}

export async function revokeProjectPermission(
  slug: string,
  emailOrDomain: string,
  actor: SessionUser
): Promise<boolean> {
  const db = await getDb();
  const project = await db.getProjectBySlug(slug);
  if (!project) throw new Error("Projeto não encontrado.");
  const role = await resolveProjectRole(project, actor);
  if (role !== "owner") {
    throw new Error("Apenas o dono do projeto pode remover permissões.");
  }
  return db.deleteProjectPermission(project.id, emailOrDomain);
}
