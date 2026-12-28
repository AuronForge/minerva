import { Pool } from "pg";
import {
  compareSemVer,
  type AnalyticsDeviceType,
  type AnalyticsEventType,
  type ApiKeyRecord,
  type ArtifactAnalyticsEvent,
  type ArtifactComment,
  type ArtifactRecord,
  type ArtifactSection,
  type ArtifactVersion,
  type CommentStatus,
  type PermissionEntry,
  type PermissionRole,
  type ProjectRecord,
  type QualityReport,
  type StoredArtifactFile,
  type UserRecord,
} from "@minerva/shared";
import type {
  DatabaseAdapter,
  ListArtifactsRawFilter,
  OtpCodeRecord,
  StoredApiKeyRecord,
  UpdateArtifactPatch,
  UpdateProjectPatch,
} from "./adapter";

function toIso(val: unknown): string {
  return val instanceof Date ? val.toISOString() : String(val);
}

function toIsoOrNull(val: unknown): string | null {
  return val === null || val === undefined ? null : toIso(val);
}

function parseJson<T>(val: unknown, fallback: T): T {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "string") return JSON.parse(val) as T;
  return val as T;
}

function mapUserRow(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    name: row.name === null ? null : String(row.name),
    isAdmin: Boolean(row.is_admin),
    createdAt: toIso(row.created_at),
  };
}

function mapOtpRow(row: Record<string, unknown>): OtpCodeRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    codeHash: String(row.code_hash),
    expiresAt: toIso(row.expires_at),
    attempts: Number(row.attempts),
    consumedAt: toIsoOrNull(row.consumed_at),
    createdAt: toIso(row.created_at),
  };
}

function mapProjectRow(row: Record<string, unknown>): ProjectRecord {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    description: row.description === null ? null : String(row.description),
    clientName: row.client_name === null ? null : String(row.client_name),
    clientLogoUrl: row.client_logo_url === null || row.client_logo_url === undefined ? null : String(row.client_logo_url),
    brandColor: row.brand_color === null || row.brand_color === undefined ? null : String(row.brand_color),
    customDomain: row.custom_domain === null || row.custom_domain === undefined ? null : String(row.custom_domain),
    ownerEmail: String(row.owner_email),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapAnalyticsRow(row: Record<string, unknown>): ArtifactAnalyticsEvent {
  return {
    id: String(row.id),
    artifactId: String(row.artifact_id),
    version: String(row.version),
    eventType: String(row.event_type) as AnalyticsEventType,
    sectionId: row.section_id === null ? null : String(row.section_id),
    sectionTitle: row.section_title === null ? null : String(row.section_title),
    viewerEmail: row.viewer_email === null ? null : String(row.viewer_email),
    viewerFingerprint: row.viewer_fingerprint === null ? null : String(row.viewer_fingerprint),
    durationMs: Number(row.duration_ms || 0),
    deviceType: (row.device_type ? String(row.device_type) : "desktop") as AnalyticsDeviceType,
    createdAt: toIso(row.created_at),
  };
}

function mapApiKeyRow(row: Record<string, unknown>): StoredApiKeyRecord {
  return {
    id: String(row.id),
    userEmail: String(row.user_email),
    name: String(row.name),
    keyPrefix: String(row.key_prefix),
    keyHash: String(row.key_hash),
    createdByEmail: String(row.created_by_email),
    lastUsedAt: toIsoOrNull(row.last_used_at),
    revokedAt: toIsoOrNull(row.revoked_at),
    createdAt: toIso(row.created_at),
  };
}

function toPublicApiKey(rec: StoredApiKeyRecord): ApiKeyRecord {
  const { keyHash: _keyHash, ...pub } = rec;
  return pub;
}

function mapCommentRow(row: Record<string, unknown>): ArtifactComment {
  return {
    id: String(row.id),
    artifactId: String(row.artifact_id),
    version: String(row.version),
    sectionId: row.section_id === null ? null : String(row.section_id),
    sectionTitle: row.section_title === null ? null : String(row.section_title),
    authorEmail: row.author_email === null ? null : String(row.author_email),
    authorName: String(row.author_name),
    body: String(row.body),
    status: String(row.status) as CommentStatus,
    resolvedByEmail: row.resolved_by_email === null ? null : String(row.resolved_by_email),
    resolvedAt: toIsoOrNull(row.resolved_at),
    createdAt: toIso(row.created_at),
  };
}

function mapPermissionRow(row: Record<string, unknown>): PermissionEntry {
  return {
    id: String(row.id),
    emailOrDomain: String(row.email_or_domain),
    role: String(row.role) as PermissionRole,
    createdAt: toIso(row.created_at),
  };
}

function mapArtifactRow(row: Record<string, unknown>): ArtifactRecord {
  return {
    id: String(row.id),
    projectId: row.project_id === null ? null : String(row.project_id),
    ownerEmail: String(row.owner_email),
    slug: String(row.slug),
    title: String(row.title),
    description: row.description === null ? null : String(row.description),
    type: String(row.type) as ArtifactRecord["type"],
    accessMode: String(row.access_mode) as ArtifactRecord["accessMode"],
    labels: parseJson<string[]>(row.labels_json, []),
    publishedVersion: row.published_version === null ? null : String(row.published_version),
    latestVersion: String(row.latest_version),
    allowMcpRead: Boolean(row.allow_mcp_read),
    viewCount: Number(row.view_count),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapVersionRow(row: Record<string, unknown>): ArtifactVersion {
  return {
    id: String(row.id),
    artifactId: String(row.artifact_id),
    version: String(row.version),
    status: String(row.status) as ArtifactVersion["status"],
    entryFile: String(row.entry_file),
    changelog: row.changelog === null ? null : String(row.changelog),
    sections: parseJson<ArtifactSection[]>(row.sections_json, []),
    quality: row.quality_json ? parseJson<QualityReport>(row.quality_json, null as unknown as QualityReport) : null,
    totalBytes: Number(row.total_bytes),
    fileCount: Number(row.file_count),
    files: parseJson<StoredArtifactFile[]>(row.files_json, []),
    createdByEmail: String(row.created_by_email),
    publishedByEmail: row.published_by_email === null ? null : String(row.published_by_email),
    publishedAt: toIsoOrNull(row.published_at),
    createdAt: toIso(row.created_at),
  };
}

export class PostgresDatabaseAdapter implements DatabaseAdapter {
  readonly dialect = "postgres" as const;
  private pool: Pool;
  private initialized = false;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString });
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT,
        is_admin BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL
      );

      CREATE TABLE IF NOT EXISTS otp_codes (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        code_hash TEXT NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        consumed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_otp_email ON otp_codes(email, created_at DESC);

      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        description TEXT,
        client_name TEXT,
        client_logo_url TEXT,
        brand_color TEXT,
        custom_domain TEXT,
        owner_email TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL
      );
      ALTER TABLE projects ADD COLUMN IF NOT EXISTS client_logo_url TEXT;
      ALTER TABLE projects ADD COLUMN IF NOT EXISTS brand_color TEXT;
      ALTER TABLE projects ADD COLUMN IF NOT EXISTS custom_domain TEXT;

      CREATE TABLE IF NOT EXISTS project_permissions (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        email_or_domain TEXT NOT NULL,
        role TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL,
        UNIQUE(project_id, email_or_domain)
      );

      CREATE TABLE IF NOT EXISTS artifacts (
        id TEXT PRIMARY KEY,
        project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
        owner_email TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        description TEXT,
        type TEXT NOT NULL,
        access_mode TEXT NOT NULL DEFAULT 'unlisted',
        labels_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        published_version TEXT,
        latest_version TEXT NOT NULL,
        allow_mcp_read BOOLEAN NOT NULL DEFAULT FALSE,
        view_count INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_artifacts_project ON artifacts(project_id);
      CREATE INDEX IF NOT EXISTS idx_artifacts_updated ON artifacts(updated_at DESC);

      CREATE TABLE IF NOT EXISTS artifact_permissions (
        id TEXT PRIMARY KEY,
        artifact_id TEXT NOT NULL REFERENCES artifacts(id) ON DELETE CASCADE,
        email_or_domain TEXT NOT NULL,
        role TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL,
        UNIQUE(artifact_id, email_or_domain)
      );

      CREATE TABLE IF NOT EXISTS artifact_versions (
        id TEXT PRIMARY KEY,
        artifact_id TEXT NOT NULL REFERENCES artifacts(id) ON DELETE CASCADE,
        version TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        entry_file TEXT NOT NULL,
        changelog TEXT,
        sections_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        quality_json JSONB,
        total_bytes INTEGER NOT NULL DEFAULT 0,
        file_count INTEGER NOT NULL DEFAULT 0,
        files_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_by_email TEXT NOT NULL,
        published_by_email TEXT,
        published_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL,
        UNIQUE(artifact_id, version)
      );
      ALTER TABLE artifact_versions ADD COLUMN IF NOT EXISTS quality_json JSONB;
      CREATE INDEX IF NOT EXISTS idx_versions_artifact ON artifact_versions(artifact_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS artifact_comments (
        id TEXT PRIMARY KEY,
        artifact_id TEXT NOT NULL REFERENCES artifacts(id) ON DELETE CASCADE,
        version TEXT NOT NULL,
        section_id TEXT,
        section_title TEXT,
        author_email TEXT,
        author_name TEXT NOT NULL,
        body TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        resolved_by_email TEXT,
        resolved_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_comments_artifact ON artifact_comments(artifact_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS artifact_analytics_events (
        id TEXT PRIMARY KEY,
        artifact_id TEXT NOT NULL REFERENCES artifacts(id) ON DELETE CASCADE,
        version TEXT NOT NULL,
        event_type TEXT NOT NULL,
        section_id TEXT,
        section_title TEXT,
        viewer_email TEXT,
        viewer_fingerprint TEXT,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        device_type TEXT NOT NULL DEFAULT 'desktop',
        created_at TIMESTAMPTZ NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_analytics_artifact ON artifact_analytics_events(artifact_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS api_keys (
        id TEXT PRIMARY KEY,
        user_email TEXT NOT NULL,
        name TEXT NOT NULL,
        key_prefix TEXT NOT NULL,
        key_hash TEXT NOT NULL UNIQUE,
        created_by_email TEXT NOT NULL,
        last_used_at TIMESTAMPTZ,
        revoked_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_api_keys_user ON api_keys(user_email, created_at DESC);
    `);
    this.initialized = true;
  }

  async upsertUser(input: {
    id: string;
    email: string;
    name?: string | null;
    isAdmin?: boolean;
    createdAt: string;
  }): Promise<UserRecord> {
    const email = input.email.trim().toLowerCase();
    const res = await this.pool.query(
      `INSERT INTO users (id, email, name, is_admin, created_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO UPDATE SET
         name = COALESCE(EXCLUDED.name, users.name),
         is_admin = users.is_admin OR EXCLUDED.is_admin
       RETURNING *`,
      [input.id, email, input.name ?? null, Boolean(input.isAdmin), input.createdAt]
    );
    return mapUserRow(res.rows[0]);
  }

  async getUserByEmail(email: string): Promise<UserRecord | null> {
    const res = await this.pool.query("SELECT * FROM users WHERE email = $1", [email.trim().toLowerCase()]);
    return res.rows[0] ? mapUserRow(res.rows[0]) : null;
  }

  async createOtpCode(record: OtpCodeRecord): Promise<void> {
    await this.pool.query(
      "INSERT INTO otp_codes (id, email, code_hash, expires_at, attempts, consumed_at, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)",
      [
        record.id,
        record.email.toLowerCase(),
        record.codeHash,
        record.expiresAt,
        record.attempts,
        record.consumedAt,
        record.createdAt,
      ]
    );
  }

  async getLatestActiveOtp(email: string): Promise<OtpCodeRecord | null> {
    const res = await this.pool.query(
      "SELECT * FROM otp_codes WHERE email = $1 AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1",
      [email.toLowerCase()]
    );
    return res.rows[0] ? mapOtpRow(res.rows[0]) : null;
  }

  async incrementOtpAttempts(id: string): Promise<void> {
    await this.pool.query("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1", [id]);
  }

  async consumeOtpCode(id: string, consumedAt: string): Promise<void> {
    await this.pool.query("UPDATE otp_codes SET consumed_at = $1 WHERE id = $2", [consumedAt, id]);
  }

  async createProject(record: ProjectRecord): Promise<ProjectRecord> {
    await this.pool.query(
      "INSERT INTO projects (id, slug, name, description, client_name, client_logo_url, brand_color, custom_domain, owner_email, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
      [
        record.id,
        record.slug,
        record.name,
        record.description,
        record.clientName,
        record.clientLogoUrl,
        record.brandColor,
        record.customDomain ? record.customDomain.toLowerCase() : null,
        record.ownerEmail.toLowerCase(),
        record.createdAt,
        record.updatedAt,
      ]
    );
    return record;
  }

  async getProjectBySlug(slug: string): Promise<ProjectRecord | null> {
    const res = await this.pool.query("SELECT * FROM projects WHERE slug = $1", [slug]);
    return res.rows[0] ? mapProjectRow(res.rows[0]) : null;
  }

  async getProjectById(id: string): Promise<ProjectRecord | null> {
    const res = await this.pool.query("SELECT * FROM projects WHERE id = $1", [id]);
    return res.rows[0] ? mapProjectRow(res.rows[0]) : null;
  }

  async getProjectByCustomDomain(domain: string): Promise<ProjectRecord | null> {
    const res = await this.pool.query("SELECT * FROM projects WHERE LOWER(custom_domain) = $1", [
      domain.trim().toLowerCase(),
    ]);
    return res.rows[0] ? mapProjectRow(res.rows[0]) : null;
  }

  async listProjects(): Promise<ProjectRecord[]> {
    const res = await this.pool.query("SELECT * FROM projects ORDER BY updated_at DESC");
    return res.rows.map(mapProjectRow);
  }

  async updateProject(slug: string, patch: UpdateProjectPatch): Promise<ProjectRecord | null> {
    const sets: string[] = ["updated_at = $1"];
    const params: unknown[] = [patch.updatedAt];
    let idx = 2;
    if (patch.name !== undefined) {
      sets.push(`name = $${idx++}`);
      params.push(patch.name);
    }
    if (patch.description !== undefined) {
      sets.push(`description = $${idx++}`);
      params.push(patch.description);
    }
    if (patch.clientName !== undefined) {
      sets.push(`client_name = $${idx++}`);
      params.push(patch.clientName);
    }
    if (patch.clientLogoUrl !== undefined) {
      sets.push(`client_logo_url = $${idx++}`);
      params.push(patch.clientLogoUrl);
    }
    if (patch.brandColor !== undefined) {
      sets.push(`brand_color = $${idx++}`);
      params.push(patch.brandColor);
    }
    if (patch.customDomain !== undefined) {
      sets.push(`custom_domain = $${idx++}`);
      params.push(patch.customDomain ? patch.customDomain.toLowerCase() : null);
    }
    params.push(slug);
    const res = await this.pool.query(
      `UPDATE projects SET ${sets.join(", ")} WHERE slug = $${idx} RETURNING *`,
      params
    );
    return res.rows[0] ? mapProjectRow(res.rows[0]) : null;
  }

  async deleteProject(slug: string): Promise<boolean> {
    const res = await this.pool.query("DELETE FROM projects WHERE slug = $1", [slug]);
    return (res.rowCount ?? 0) > 0;
  }

  async listProjectPermissions(projectId: string): Promise<PermissionEntry[]> {
    const res = await this.pool.query(
      "SELECT * FROM project_permissions WHERE project_id = $1 ORDER BY created_at ASC",
      [projectId]
    );
    return res.rows.map(mapPermissionRow);
  }

  async upsertProjectPermission(projectId: string, entry: PermissionEntry): Promise<PermissionEntry> {
    const res = await this.pool.query(
      `INSERT INTO project_permissions (id, project_id, email_or_domain, role, created_at)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (project_id, email_or_domain) DO UPDATE SET role = EXCLUDED.role
       RETURNING *`,
      [entry.id, projectId, entry.emailOrDomain.toLowerCase(), entry.role, entry.createdAt]
    );
    return mapPermissionRow(res.rows[0]);
  }

  async deleteProjectPermission(projectId: string, emailOrDomain: string): Promise<boolean> {
    const res = await this.pool.query(
      "DELETE FROM project_permissions WHERE project_id = $1 AND email_or_domain = $2",
      [projectId, emailOrDomain.toLowerCase()]
    );
    return (res.rowCount ?? 0) > 0;
  }

  async getArtifactBySlug(slug: string): Promise<ArtifactRecord | null> {
    const res = await this.pool.query("SELECT * FROM artifacts WHERE slug = $1", [slug]);
    return res.rows[0] ? mapArtifactRow(res.rows[0]) : null;
  }

  async getArtifactById(id: string): Promise<ArtifactRecord | null> {
    const res = await this.pool.query("SELECT * FROM artifacts WHERE id = $1", [id]);
    return res.rows[0] ? mapArtifactRow(res.rows[0]) : null;
  }

  async listArtifacts(filter: ListArtifactsRawFilter): Promise<ArtifactRecord[]> {
    const where: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (filter.type) {
      where.push(`type = $${idx++}`);
      params.push(filter.type);
    }
    if (filter.accessMode) {
      where.push(`access_mode = $${idx++}`);
      params.push(filter.accessMode);
    }
    if (filter.projectId) {
      where.push(`project_id = $${idx++}`);
      params.push(filter.projectId);
    }
    if (filter.label?.trim()) {
      where.push(`LOWER(labels_json::text) LIKE $${idx++}`);
      params.push(`%"${filter.label.trim().toLowerCase()}"%`);
    }
    if (filter.search?.trim()) {
      const p = `%${filter.search.trim().toLowerCase()}%`;
      where.push(
        `(LOWER(title) LIKE $${idx} OR LOWER(slug) LIKE $${idx} OR LOWER(COALESCE(description, '')) LIKE $${idx} OR LOWER(labels_json::text) LIKE $${idx})`
      );
      params.push(p);
      idx++;
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const res = await this.pool.query(`SELECT * FROM artifacts ${whereSql} ORDER BY updated_at DESC`, params);
    return res.rows.map(mapArtifactRow);
  }

  async createArtifact(record: Omit<ArtifactRecord, "viewCount">): Promise<ArtifactRecord> {
    await this.pool.query(
      `INSERT INTO artifacts (
        id, project_id, owner_email, slug, title, description, type, access_mode,
        labels_json, published_version, latest_version, allow_mcp_read, view_count, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,0,$13,$14)`,
      [
        record.id,
        record.projectId,
        record.ownerEmail.toLowerCase(),
        record.slug,
        record.title,
        record.description,
        record.type,
        record.accessMode,
        JSON.stringify(record.labels),
        record.publishedVersion,
        record.latestVersion,
        record.allowMcpRead,
        record.createdAt,
        record.updatedAt,
      ]
    );
    return { ...record, viewCount: 0 };
  }

  async updateArtifact(slug: string, patch: UpdateArtifactPatch): Promise<ArtifactRecord | null> {
    const sets: string[] = ["updated_at = $1"];
    const params: unknown[] = [patch.updatedAt];
    let idx = 2;

    if (patch.title !== undefined) {
      sets.push(`title = $${idx++}`);
      params.push(patch.title);
    }
    if (patch.description !== undefined) {
      sets.push(`description = $${idx++}`);
      params.push(patch.description);
    }
    if (patch.projectId !== undefined) {
      sets.push(`project_id = $${idx++}`);
      params.push(patch.projectId);
    }
    if (patch.accessMode !== undefined) {
      sets.push(`access_mode = $${idx++}`);
      params.push(patch.accessMode);
    }
    if (patch.labels !== undefined) {
      sets.push(`labels_json = $${idx++}::jsonb`);
      params.push(JSON.stringify(patch.labels));
    }
    if (patch.publishedVersion !== undefined) {
      sets.push(`published_version = $${idx++}`);
      params.push(patch.publishedVersion);
    }
    if (patch.latestVersion !== undefined) {
      sets.push(`latest_version = $${idx++}`);
      params.push(patch.latestVersion);
    }
    if (patch.allowMcpRead !== undefined) {
      sets.push(`allow_mcp_read = $${idx++}`);
      params.push(patch.allowMcpRead);
    }

    params.push(slug);
    const res = await this.pool.query(
      `UPDATE artifacts SET ${sets.join(", ")} WHERE slug = $${idx} RETURNING *`,
      params
    );
    return res.rows[0] ? mapArtifactRow(res.rows[0]) : null;
  }

  async incrementViewCount(slug: string): Promise<void> {
    await this.pool.query("UPDATE artifacts SET view_count = view_count + 1 WHERE slug = $1", [slug]);
  }

  async deleteArtifact(slug: string): Promise<boolean> {
    const res = await this.pool.query("DELETE FROM artifacts WHERE slug = $1", [slug]);
    return (res.rowCount ?? 0) > 0;
  }

  async listArtifactPermissions(artifactId: string): Promise<PermissionEntry[]> {
    const res = await this.pool.query(
      "SELECT * FROM artifact_permissions WHERE artifact_id = $1 ORDER BY created_at ASC",
      [artifactId]
    );
    return res.rows.map(mapPermissionRow);
  }

  async upsertArtifactPermission(artifactId: string, entry: PermissionEntry): Promise<PermissionEntry> {
    const res = await this.pool.query(
      `INSERT INTO artifact_permissions (id, artifact_id, email_or_domain, role, created_at)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (artifact_id, email_or_domain) DO UPDATE SET role = EXCLUDED.role
       RETURNING *`,
      [entry.id, artifactId, entry.emailOrDomain.toLowerCase(), entry.role, entry.createdAt]
    );
    return mapPermissionRow(res.rows[0]);
  }

  async deleteArtifactPermission(artifactId: string, emailOrDomain: string): Promise<boolean> {
    const res = await this.pool.query(
      "DELETE FROM artifact_permissions WHERE artifact_id = $1 AND email_or_domain = $2",
      [artifactId, emailOrDomain.toLowerCase()]
    );
    return (res.rowCount ?? 0) > 0;
  }

  async createVersion(version: ArtifactVersion): Promise<ArtifactVersion> {
    await this.pool.query(
      `INSERT INTO artifact_versions (
        id, artifact_id, version, status, entry_file, changelog, sections_json, quality_json,
        total_bytes, file_count, files_json, created_by_email, published_by_email, published_at, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11::jsonb,$12,$13,$14,$15)`,
      [
        version.id,
        version.artifactId,
        version.version,
        version.status,
        version.entryFile,
        version.changelog,
        JSON.stringify(version.sections),
        version.quality ? JSON.stringify(version.quality) : null,
        version.totalBytes,
        version.fileCount,
        JSON.stringify(version.files),
        version.createdByEmail.toLowerCase(),
        version.publishedByEmail ? version.publishedByEmail.toLowerCase() : null,
        version.publishedAt,
        version.createdAt,
      ]
    );
    return version;
  }

  async listVersions(artifactId: string): Promise<ArtifactVersion[]> {
    const res = await this.pool.query("SELECT * FROM artifact_versions WHERE artifact_id = $1", [
      artifactId,
    ]);
    return res.rows.map(mapVersionRow).sort((a, b) => compareSemVer(b.version, a.version));
  }

  async getVersion(artifactId: string, version: string): Promise<ArtifactVersion | null> {
    const res = await this.pool.query(
      "SELECT * FROM artifact_versions WHERE artifact_id = $1 AND version = $2",
      [artifactId, version]
    );
    return res.rows[0] ? mapVersionRow(res.rows[0]) : null;
  }

  async markVersionPublished(
    artifactId: string,
    version: string,
    publishedByEmail: string,
    publishedAt: string
  ): Promise<ArtifactVersion | null> {
    const res = await this.pool.query(
      "UPDATE artifact_versions SET status = 'published', published_by_email = $1, published_at = $2 WHERE artifact_id = $3 AND version = $4 RETURNING *",
      [publishedByEmail.toLowerCase(), publishedAt, artifactId, version]
    );
    return res.rows[0] ? mapVersionRow(res.rows[0]) : null;
  }

  async listComments(
    artifactId: string,
    filter?: { version?: string; status?: CommentStatus; sectionId?: string }
  ): Promise<ArtifactComment[]> {
    const where: string[] = ["artifact_id = $1"];
    const params: unknown[] = [artifactId];
    let idx = 2;
    if (filter?.version) {
      where.push(`version = $${idx++}`);
      params.push(filter.version);
    }
    if (filter?.status) {
      where.push(`status = $${idx++}`);
      params.push(filter.status);
    }
    if (filter?.sectionId) {
      where.push(`section_id = $${idx++}`);
      params.push(filter.sectionId);
    }
    const res = await this.pool.query(
      `SELECT * FROM artifact_comments WHERE ${where.join(" AND ")} ORDER BY created_at DESC`,
      params
    );
    return res.rows.map(mapCommentRow);
  }

  async getCommentById(commentId: string): Promise<ArtifactComment | null> {
    const res = await this.pool.query("SELECT * FROM artifact_comments WHERE id = $1", [commentId]);
    return res.rows[0] ? mapCommentRow(res.rows[0]) : null;
  }

  async createComment(comment: ArtifactComment): Promise<ArtifactComment> {
    await this.pool.query(
      `INSERT INTO artifact_comments (
        id, artifact_id, version, section_id, section_title, author_email, author_name,
        body, status, resolved_by_email, resolved_at, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        comment.id,
        comment.artifactId,
        comment.version,
        comment.sectionId,
        comment.sectionTitle,
        comment.authorEmail ? comment.authorEmail.toLowerCase() : null,
        comment.authorName,
        comment.body,
        comment.status,
        comment.resolvedByEmail ? comment.resolvedByEmail.toLowerCase() : null,
        comment.resolvedAt,
        comment.createdAt,
      ]
    );
    return comment;
  }

  async updateCommentStatus(
    commentId: string,
    status: CommentStatus,
    resolvedByEmail: string | null,
    resolvedAt: string | null
  ): Promise<ArtifactComment | null> {
    const res = await this.pool.query(
      "UPDATE artifact_comments SET status = $1, resolved_by_email = $2, resolved_at = $3 WHERE id = $4 RETURNING *",
      [status, resolvedByEmail ? resolvedByEmail.toLowerCase() : null, resolvedAt, commentId]
    );
    return res.rows[0] ? mapCommentRow(res.rows[0]) : null;
  }

  async deleteComment(commentId: string): Promise<boolean> {
    const res = await this.pool.query("DELETE FROM artifact_comments WHERE id = $1", [commentId]);
    return (res.rowCount ?? 0) > 0;
  }

  async recordAnalyticsEvent(event: ArtifactAnalyticsEvent): Promise<void> {
    await this.pool.query(
      `INSERT INTO artifact_analytics_events (
        id, artifact_id, version, event_type, section_id, section_title,
        viewer_email, viewer_fingerprint, duration_ms, device_type, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        event.id,
        event.artifactId,
        event.version,
        event.eventType,
        event.sectionId,
        event.sectionTitle,
        event.viewerEmail ? event.viewerEmail.toLowerCase() : null,
        event.viewerFingerprint,
        event.durationMs,
        event.deviceType,
        event.createdAt,
      ]
    );
  }

  async listAnalyticsEvents(artifactId: string, sinceIso?: string): Promise<ArtifactAnalyticsEvent[]> {
    const res = sinceIso
      ? await this.pool.query(
          "SELECT * FROM artifact_analytics_events WHERE artifact_id = $1 AND created_at >= $2 ORDER BY created_at DESC",
          [artifactId, sinceIso]
        )
      : await this.pool.query(
          "SELECT * FROM artifact_analytics_events WHERE artifact_id = $1 ORDER BY created_at DESC",
          [artifactId]
        );
    return res.rows.map(mapAnalyticsRow);
  }

  async createApiKey(record: StoredApiKeyRecord): Promise<ApiKeyRecord> {
    await this.pool.query(
      `INSERT INTO api_keys (
        id, user_email, name, key_prefix, key_hash, created_by_email, last_used_at, revoked_at, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        record.id,
        record.userEmail.toLowerCase(),
        record.name,
        record.keyPrefix,
        record.keyHash,
        record.createdByEmail.toLowerCase(),
        record.lastUsedAt,
        record.revokedAt,
        record.createdAt,
      ]
    );
    return toPublicApiKey(record);
  }

  async getApiKeyByHash(keyHash: string): Promise<StoredApiKeyRecord | null> {
    const res = await this.pool.query("SELECT * FROM api_keys WHERE key_hash = $1", [keyHash]);
    return res.rows[0] ? mapApiKeyRow(res.rows[0]) : null;
  }

  async getApiKeyById(id: string): Promise<ApiKeyRecord | null> {
    const res = await this.pool.query("SELECT * FROM api_keys WHERE id = $1", [id]);
    return res.rows[0] ? toPublicApiKey(mapApiKeyRow(res.rows[0])) : null;
  }

  async listApiKeys(userEmail?: string): Promise<ApiKeyRecord[]> {
    const res = userEmail
      ? await this.pool.query(
          "SELECT * FROM api_keys WHERE user_email = $1 ORDER BY created_at DESC",
          [userEmail.toLowerCase()]
        )
      : await this.pool.query("SELECT * FROM api_keys ORDER BY created_at DESC");
    return res.rows.map((r) => toPublicApiKey(mapApiKeyRow(r)));
  }

  async touchApiKeyLastUsed(id: string, usedAt: string): Promise<void> {
    await this.pool.query("UPDATE api_keys SET last_used_at = $1 WHERE id = $2", [usedAt, id]);
  }

  async revokeApiKey(id: string, revokedAt: string): Promise<boolean> {
    const res = await this.pool.query(
      "UPDATE api_keys SET revoked_at = $1 WHERE id = $2 AND revoked_at IS NULL",
      [revokedAt, id]
    );
    return (res.rowCount ?? 0) > 0;
  }
}
