import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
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

interface SqliteStatement {
  run(...params: unknown[]): { changes: number };
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
}

interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
}

function mapUserRow(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    name: row.name === null ? null : String(row.name),
    isAdmin: Boolean(row.is_admin),
    createdAt: String(row.created_at),
  };
}

function mapOtpRow(row: Record<string, unknown>): OtpCodeRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    codeHash: String(row.code_hash),
    expiresAt: String(row.expires_at),
    attempts: Number(row.attempts),
    consumedAt: row.consumed_at === null ? null : String(row.consumed_at),
    createdAt: String(row.created_at),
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
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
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
    createdAt: String(row.created_at),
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
    lastUsedAt: row.last_used_at === null ? null : String(row.last_used_at),
    revokedAt: row.revoked_at === null ? null : String(row.revoked_at),
    createdAt: String(row.created_at),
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
    resolvedAt: row.resolved_at === null ? null : String(row.resolved_at),
    createdAt: String(row.created_at),
  };
}

function mapPermissionRow(row: Record<string, unknown>): PermissionEntry {
  return {
    id: String(row.id),
    emailOrDomain: String(row.email_or_domain),
    role: String(row.role) as PermissionRole,
    createdAt: String(row.created_at),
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
    labels: JSON.parse(String(row.labels_json || "[]")) as string[],
    publishedVersion: row.published_version === null ? null : String(row.published_version),
    latestVersion: String(row.latest_version),
    allowMcpRead: Boolean(row.allow_mcp_read),
    viewCount: Number(row.view_count),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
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
    sections: JSON.parse(String(row.sections_json || "[]")) as ArtifactSection[],
    quality: row.quality_json ? (JSON.parse(String(row.quality_json)) as QualityReport) : null,
    totalBytes: Number(row.total_bytes),
    fileCount: Number(row.file_count),
    files: JSON.parse(String(row.files_json || "[]")) as StoredArtifactFile[],
    createdByEmail: String(row.created_by_email),
    publishedByEmail: row.published_by_email === null ? null : String(row.published_by_email),
    publishedAt: row.published_at === null ? null : String(row.published_at),
    createdAt: String(row.created_at),
  };
}

export class SqliteDatabaseAdapter implements DatabaseAdapter {
  readonly dialect = "sqlite" as const;
  private db: SqliteDatabase | null = null;

  constructor(private readonly dbPath: string) {}

  private conn(): SqliteDatabase {
    if (!this.db) throw new Error("SQLite database not initialized.");
    return this.db;
  }

  async init(): Promise<void> {
    if (this.db) return;
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    const req = createRequire(import.meta.url);
    const mod = req("node:sqlite") as { DatabaseSync: new (filePath: string) => SqliteDatabase };
    this.db = new mod.DatabaseSync(this.dbPath);

    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT,
        is_admin INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS otp_codes (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        code_hash TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        consumed_at TEXT,
        created_at TEXT NOT NULL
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
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS project_permissions (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        email_or_domain TEXT NOT NULL,
        role TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(project_id, email_or_domain),
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS artifacts (
        id TEXT PRIMARY KEY,
        project_id TEXT,
        owner_email TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        description TEXT,
        type TEXT NOT NULL,
        access_mode TEXT NOT NULL DEFAULT 'unlisted',
        labels_json TEXT NOT NULL DEFAULT '[]',
        published_version TEXT,
        latest_version TEXT NOT NULL,
        allow_mcp_read INTEGER NOT NULL DEFAULT 0,
        view_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_artifacts_project ON artifacts(project_id);
      CREATE INDEX IF NOT EXISTS idx_artifacts_updated ON artifacts(updated_at DESC);

      CREATE TABLE IF NOT EXISTS artifact_permissions (
        id TEXT PRIMARY KEY,
        artifact_id TEXT NOT NULL,
        email_or_domain TEXT NOT NULL,
        role TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(artifact_id, email_or_domain),
        FOREIGN KEY (artifact_id) REFERENCES artifacts(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS artifact_versions (
        id TEXT PRIMARY KEY,
        artifact_id TEXT NOT NULL,
        version TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        entry_file TEXT NOT NULL,
        changelog TEXT,
        sections_json TEXT NOT NULL DEFAULT '[]',
        quality_json TEXT,
        total_bytes INTEGER NOT NULL DEFAULT 0,
        file_count INTEGER NOT NULL DEFAULT 0,
        files_json TEXT NOT NULL DEFAULT '[]',
        created_by_email TEXT NOT NULL,
        published_by_email TEXT,
        published_at TEXT,
        created_at TEXT NOT NULL,
        UNIQUE(artifact_id, version),
        FOREIGN KEY (artifact_id) REFERENCES artifacts(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_versions_artifact ON artifact_versions(artifact_id, created_at DESC);
      CREATE TABLE IF NOT EXISTS artifact_comments (
        id TEXT PRIMARY KEY,
        artifact_id TEXT NOT NULL,
        version TEXT NOT NULL,
        section_id TEXT,
        section_title TEXT,
        author_email TEXT,
        author_name TEXT NOT NULL,
        body TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        resolved_by_email TEXT,
        resolved_at TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (artifact_id) REFERENCES artifacts(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_comments_artifact ON artifact_comments(artifact_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS artifact_analytics_events (
        id TEXT PRIMARY KEY,
        artifact_id TEXT NOT NULL,
        version TEXT NOT NULL,
        event_type TEXT NOT NULL,
        section_id TEXT,
        section_title TEXT,
        viewer_email TEXT,
        viewer_fingerprint TEXT,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        device_type TEXT NOT NULL DEFAULT 'desktop',
        created_at TEXT NOT NULL,
        FOREIGN KEY (artifact_id) REFERENCES artifacts(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_analytics_artifact ON artifact_analytics_events(artifact_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS api_keys (
        id TEXT PRIMARY KEY,
        user_email TEXT NOT NULL,
        name TEXT NOT NULL,
        key_prefix TEXT NOT NULL,
        key_hash TEXT NOT NULL UNIQUE,
        created_by_email TEXT NOT NULL,
        last_used_at TEXT,
        revoked_at TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_api_keys_user ON api_keys(user_email, created_at DESC);
    `);

    // Safe migrations for existing SQLite databases
    const verCols = this.db.prepare("PRAGMA table_info(artifact_versions)").all();
    if (!verCols.some((c) => String(c.name) === "quality_json")) {
      this.db.exec("ALTER TABLE artifact_versions ADD COLUMN quality_json TEXT");
    }
    const projCols = this.db.prepare("PRAGMA table_info(projects)").all();
    if (!projCols.some((c) => String(c.name) === "client_logo_url")) {
      this.db.exec("ALTER TABLE projects ADD COLUMN client_logo_url TEXT");
    }
    if (!projCols.some((c) => String(c.name) === "brand_color")) {
      this.db.exec("ALTER TABLE projects ADD COLUMN brand_color TEXT");
    }
    if (!projCols.some((c) => String(c.name) === "custom_domain")) {
      this.db.exec("ALTER TABLE projects ADD COLUMN custom_domain TEXT");
    }
  }

  async upsertUser(input: {
    id: string;
    email: string;
    name?: string | null;
    isAdmin?: boolean;
    createdAt: string;
  }): Promise<UserRecord> {
    const email = input.email.trim().toLowerCase();
    const existing = await this.getUserByEmail(email);
    if (existing) {
      if (input.name !== undefined || input.isAdmin !== undefined) {
        this.conn()
          .prepare("UPDATE users SET name = COALESCE(?, name), is_admin = ? WHERE email = ?")
          .run(input.name ?? null, input.isAdmin ? 1 : existing.isAdmin ? 1 : 0, email);
      }
      return (await this.getUserByEmail(email))!;
    }
    this.conn()
      .prepare("INSERT INTO users (id, email, name, is_admin, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(input.id, email, input.name ?? null, input.isAdmin ? 1 : 0, input.createdAt);
    return (await this.getUserByEmail(email))!;
  }

  async getUserByEmail(email: string): Promise<UserRecord | null> {
    const row = this.conn().prepare("SELECT * FROM users WHERE email = ?").get(email.trim().toLowerCase());
    return row ? mapUserRow(row) : null;
  }

  async createOtpCode(record: OtpCodeRecord): Promise<void> {
    this.conn()
      .prepare(
        "INSERT INTO otp_codes (id, email, code_hash, expires_at, attempts, consumed_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        record.id,
        record.email.toLowerCase(),
        record.codeHash,
        record.expiresAt,
        record.attempts,
        record.consumedAt,
        record.createdAt
      );
  }

  async getLatestActiveOtp(email: string): Promise<OtpCodeRecord | null> {
    const row = this.conn()
      .prepare(
        "SELECT * FROM otp_codes WHERE email = ? AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1"
      )
      .get(email.toLowerCase());
    return row ? mapOtpRow(row) : null;
  }

  async incrementOtpAttempts(id: string): Promise<void> {
    this.conn().prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?").run(id);
  }

  async consumeOtpCode(id: string, consumedAt: string): Promise<void> {
    this.conn().prepare("UPDATE otp_codes SET consumed_at = ? WHERE id = ?").run(consumedAt, id);
  }

  async createProject(record: ProjectRecord): Promise<ProjectRecord> {
    this.conn()
      .prepare(
        "INSERT INTO projects (id, slug, name, description, client_name, client_logo_url, brand_color, custom_domain, owner_email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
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
        record.updatedAt
      );
    return record;
  }

  async getProjectBySlug(slug: string): Promise<ProjectRecord | null> {
    const row = this.conn().prepare("SELECT * FROM projects WHERE slug = ?").get(slug);
    return row ? mapProjectRow(row) : null;
  }

  async getProjectById(id: string): Promise<ProjectRecord | null> {
    const row = this.conn().prepare("SELECT * FROM projects WHERE id = ?").get(id);
    return row ? mapProjectRow(row) : null;
  }

  async getProjectByCustomDomain(domain: string): Promise<ProjectRecord | null> {
    const row = this.conn()
      .prepare("SELECT * FROM projects WHERE LOWER(custom_domain) = ?")
      .get(domain.trim().toLowerCase());
    return row ? mapProjectRow(row) : null;
  }

  async listProjects(): Promise<ProjectRecord[]> {
    const rows = this.conn().prepare("SELECT * FROM projects ORDER BY updated_at DESC").all();
    return rows.map(mapProjectRow);
  }

  async updateProject(slug: string, patch: UpdateProjectPatch): Promise<ProjectRecord | null> {
    const sets: string[] = ["updated_at = ?"];
    const params: unknown[] = [patch.updatedAt];
    if (patch.name !== undefined) {
      sets.push("name = ?");
      params.push(patch.name);
    }
    if (patch.description !== undefined) {
      sets.push("description = ?");
      params.push(patch.description);
    }
    if (patch.clientName !== undefined) {
      sets.push("client_name = ?");
      params.push(patch.clientName);
    }
    if (patch.clientLogoUrl !== undefined) {
      sets.push("client_logo_url = ?");
      params.push(patch.clientLogoUrl);
    }
    if (patch.brandColor !== undefined) {
      sets.push("brand_color = ?");
      params.push(patch.brandColor);
    }
    if (patch.customDomain !== undefined) {
      sets.push("custom_domain = ?");
      params.push(patch.customDomain ? patch.customDomain.toLowerCase() : null);
    }
    params.push(slug);
    const res = this.conn().prepare(`UPDATE projects SET ${sets.join(", ")} WHERE slug = ?`).run(...params);
    if (res.changes === 0) return null;
    return this.getProjectBySlug(slug);
  }

  async deleteProject(slug: string): Promise<boolean> {
    const res = this.conn().prepare("DELETE FROM projects WHERE slug = ?").run(slug);
    return res.changes > 0;
  }

  async listProjectPermissions(projectId: string): Promise<PermissionEntry[]> {
    const rows = this.conn()
      .prepare("SELECT * FROM project_permissions WHERE project_id = ? ORDER BY created_at ASC")
      .all(projectId);
    return rows.map(mapPermissionRow);
  }

  async upsertProjectPermission(projectId: string, entry: PermissionEntry): Promise<PermissionEntry> {
    const key = entry.emailOrDomain.toLowerCase();
    this.conn()
      .prepare(
        `INSERT INTO project_permissions (id, project_id, email_or_domain, role, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(project_id, email_or_domain) DO UPDATE SET role = excluded.role`
      )
      .run(entry.id, projectId, key, entry.role, entry.createdAt);
    const row = this.conn()
      .prepare("SELECT * FROM project_permissions WHERE project_id = ? AND email_or_domain = ?")
      .get(projectId, key);
    return mapPermissionRow(row!);
  }

  async deleteProjectPermission(projectId: string, emailOrDomain: string): Promise<boolean> {
    const res = this.conn()
      .prepare("DELETE FROM project_permissions WHERE project_id = ? AND email_or_domain = ?")
      .run(projectId, emailOrDomain.toLowerCase());
    return res.changes > 0;
  }

  async getArtifactBySlug(slug: string): Promise<ArtifactRecord | null> {
    const row = this.conn().prepare("SELECT * FROM artifacts WHERE slug = ?").get(slug);
    return row ? mapArtifactRow(row) : null;
  }

  async getArtifactById(id: string): Promise<ArtifactRecord | null> {
    const row = this.conn().prepare("SELECT * FROM artifacts WHERE id = ?").get(id);
    return row ? mapArtifactRow(row) : null;
  }

  async listArtifacts(filter: ListArtifactsRawFilter): Promise<ArtifactRecord[]> {
    const where: string[] = [];
    const params: unknown[] = [];

    if (filter.type) {
      where.push("type = ?");
      params.push(filter.type);
    }
    if (filter.accessMode) {
      where.push("access_mode = ?");
      params.push(filter.accessMode);
    }
    if (filter.projectId) {
      where.push("project_id = ?");
      params.push(filter.projectId);
    }
    if (filter.label?.trim()) {
      where.push("LOWER(labels_json) LIKE ?");
      params.push(`%"${filter.label.trim().toLowerCase()}"%`);
    }
    if (filter.search?.trim()) {
      const p = `%${filter.search.trim().toLowerCase()}%`;
      where.push(
        "(LOWER(title) LIKE ? OR LOWER(slug) LIKE ? OR LOWER(COALESCE(description, '')) LIKE ? OR LOWER(labels_json) LIKE ?)"
      );
      params.push(p, p, p, p);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const rows = this.conn()
      .prepare(`SELECT * FROM artifacts ${whereSql} ORDER BY updated_at DESC`)
      .all(...params);
    return rows.map(mapArtifactRow);
  }

  async createArtifact(record: Omit<ArtifactRecord, "viewCount">): Promise<ArtifactRecord> {
    this.conn()
      .prepare(
        `INSERT INTO artifacts (
          id, project_id, owner_email, slug, title, description, type, access_mode,
          labels_json, published_version, latest_version, allow_mcp_read, view_count, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .run(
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
        record.allowMcpRead ? 1 : 0,
        record.createdAt,
        record.updatedAt
      );
    return { ...record, viewCount: 0 };
  }

  async updateArtifact(slug: string, patch: UpdateArtifactPatch): Promise<ArtifactRecord | null> {
    const sets: string[] = ["updated_at = ?"];
    const params: unknown[] = [patch.updatedAt];

    if (patch.title !== undefined) {
      sets.push("title = ?");
      params.push(patch.title);
    }
    if (patch.description !== undefined) {
      sets.push("description = ?");
      params.push(patch.description);
    }
    if (patch.projectId !== undefined) {
      sets.push("project_id = ?");
      params.push(patch.projectId);
    }
    if (patch.accessMode !== undefined) {
      sets.push("access_mode = ?");
      params.push(patch.accessMode);
    }
    if (patch.labels !== undefined) {
      sets.push("labels_json = ?");
      params.push(JSON.stringify(patch.labels));
    }
    if (patch.publishedVersion !== undefined) {
      sets.push("published_version = ?");
      params.push(patch.publishedVersion);
    }
    if (patch.latestVersion !== undefined) {
      sets.push("latest_version = ?");
      params.push(patch.latestVersion);
    }
    if (patch.allowMcpRead !== undefined) {
      sets.push("allow_mcp_read = ?");
      params.push(patch.allowMcpRead ? 1 : 0);
    }

    params.push(slug);
    const res = this.conn().prepare(`UPDATE artifacts SET ${sets.join(", ")} WHERE slug = ?`).run(...params);
    if (res.changes === 0) return null;
    return this.getArtifactBySlug(slug);
  }

  async incrementViewCount(slug: string): Promise<void> {
    this.conn().prepare("UPDATE artifacts SET view_count = view_count + 1 WHERE slug = ?").run(slug);
  }

  async deleteArtifact(slug: string): Promise<boolean> {
    const res = this.conn().prepare("DELETE FROM artifacts WHERE slug = ?").run(slug);
    return res.changes > 0;
  }

  async listArtifactPermissions(artifactId: string): Promise<PermissionEntry[]> {
    const rows = this.conn()
      .prepare("SELECT * FROM artifact_permissions WHERE artifact_id = ? ORDER BY created_at ASC")
      .all(artifactId);
    return rows.map(mapPermissionRow);
  }

  async upsertArtifactPermission(artifactId: string, entry: PermissionEntry): Promise<PermissionEntry> {
    const key = entry.emailOrDomain.toLowerCase();
    this.conn()
      .prepare(
        `INSERT INTO artifact_permissions (id, artifact_id, email_or_domain, role, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(artifact_id, email_or_domain) DO UPDATE SET role = excluded.role`
      )
      .run(entry.id, artifactId, key, entry.role, entry.createdAt);
    const row = this.conn()
      .prepare("SELECT * FROM artifact_permissions WHERE artifact_id = ? AND email_or_domain = ?")
      .get(artifactId, key);
    return mapPermissionRow(row!);
  }

  async deleteArtifactPermission(artifactId: string, emailOrDomain: string): Promise<boolean> {
    const res = this.conn()
      .prepare("DELETE FROM artifact_permissions WHERE artifact_id = ? AND email_or_domain = ?")
      .run(artifactId, emailOrDomain.toLowerCase());
    return res.changes > 0;
  }

  async createVersion(version: ArtifactVersion): Promise<ArtifactVersion> {
    this.conn()
      .prepare(
        `INSERT INTO artifact_versions (
          id, artifact_id, version, status, entry_file, changelog, sections_json, quality_json,
          total_bytes, file_count, files_json, created_by_email, published_by_email, published_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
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
        version.createdAt
      );
    return version;
  }

  async listVersions(artifactId: string): Promise<ArtifactVersion[]> {
    const rows = this.conn()
      .prepare("SELECT * FROM artifact_versions WHERE artifact_id = ?")
      .all(artifactId);
    return rows.map(mapVersionRow).sort((a, b) => compareSemVer(b.version, a.version));
  }

  async getVersion(artifactId: string, version: string): Promise<ArtifactVersion | null> {
    const row = this.conn()
      .prepare("SELECT * FROM artifact_versions WHERE artifact_id = ? AND version = ?")
      .get(artifactId, version);
    return row ? mapVersionRow(row) : null;
  }

  async markVersionPublished(
    artifactId: string,
    version: string,
    publishedByEmail: string,
    publishedAt: string
  ): Promise<ArtifactVersion | null> {
    const res = this.conn()
      .prepare(
        "UPDATE artifact_versions SET status = 'published', published_by_email = ?, published_at = ? WHERE artifact_id = ? AND version = ?"
      )
      .run(publishedByEmail.toLowerCase(), publishedAt, artifactId, version);
    if (res.changes === 0) return null;
    return this.getVersion(artifactId, version);
  }

  async listComments(
    artifactId: string,
    filter?: { version?: string; status?: CommentStatus; sectionId?: string }
  ): Promise<ArtifactComment[]> {
    const where: string[] = ["artifact_id = ?"];
    const params: unknown[] = [artifactId];
    if (filter?.version) {
      where.push("version = ?");
      params.push(filter.version);
    }
    if (filter?.status) {
      where.push("status = ?");
      params.push(filter.status);
    }
    if (filter?.sectionId) {
      where.push("section_id = ?");
      params.push(filter.sectionId);
    }
    const rows = this.conn()
      .prepare(`SELECT * FROM artifact_comments WHERE ${where.join(" AND ")} ORDER BY created_at DESC`)
      .all(...params);
    return rows.map(mapCommentRow);
  }

  async getCommentById(commentId: string): Promise<ArtifactComment | null> {
    const row = this.conn().prepare("SELECT * FROM artifact_comments WHERE id = ?").get(commentId);
    return row ? mapCommentRow(row) : null;
  }

  async createComment(comment: ArtifactComment): Promise<ArtifactComment> {
    this.conn()
      .prepare(
        `INSERT INTO artifact_comments (
          id, artifact_id, version, section_id, section_title, author_email, author_name,
          body, status, resolved_by_email, resolved_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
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
        comment.createdAt
      );
    return comment;
  }

  async updateCommentStatus(
    commentId: string,
    status: CommentStatus,
    resolvedByEmail: string | null,
    resolvedAt: string | null
  ): Promise<ArtifactComment | null> {
    const res = this.conn()
      .prepare("UPDATE artifact_comments SET status = ?, resolved_by_email = ?, resolved_at = ? WHERE id = ?")
      .run(status, resolvedByEmail ? resolvedByEmail.toLowerCase() : null, resolvedAt, commentId);
    if (res.changes === 0) return null;
    return this.getCommentById(commentId);
  }

  async deleteComment(commentId: string): Promise<boolean> {
    const res = this.conn().prepare("DELETE FROM artifact_comments WHERE id = ?").run(commentId);
    return res.changes > 0;
  }

  async recordAnalyticsEvent(event: ArtifactAnalyticsEvent): Promise<void> {
    this.conn()
      .prepare(
        `INSERT INTO artifact_analytics_events (
          id, artifact_id, version, event_type, section_id, section_title,
          viewer_email, viewer_fingerprint, duration_ms, device_type, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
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
        event.createdAt
      );
  }

  async listAnalyticsEvents(artifactId: string, sinceIso?: string): Promise<ArtifactAnalyticsEvent[]> {
    const rows = sinceIso
      ? this.conn()
          .prepare(
            "SELECT * FROM artifact_analytics_events WHERE artifact_id = ? AND created_at >= ? ORDER BY created_at DESC"
          )
          .all(artifactId, sinceIso)
      : this.conn()
          .prepare("SELECT * FROM artifact_analytics_events WHERE artifact_id = ? ORDER BY created_at DESC")
          .all(artifactId);
    return rows.map(mapAnalyticsRow);
  }

  async createApiKey(record: StoredApiKeyRecord): Promise<ApiKeyRecord> {
    this.conn()
      .prepare(
        `INSERT INTO api_keys (
          id, user_email, name, key_prefix, key_hash, created_by_email, last_used_at, revoked_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        record.id,
        record.userEmail.toLowerCase(),
        record.name,
        record.keyPrefix,
        record.keyHash,
        record.createdByEmail.toLowerCase(),
        record.lastUsedAt,
        record.revokedAt,
        record.createdAt
      );
    return toPublicApiKey(record);
  }

  async getApiKeyByHash(keyHash: string): Promise<StoredApiKeyRecord | null> {
    const row = this.conn().prepare("SELECT * FROM api_keys WHERE key_hash = ?").get(keyHash);
    return row ? mapApiKeyRow(row) : null;
  }

  async getApiKeyById(id: string): Promise<ApiKeyRecord | null> {
    const row = this.conn().prepare("SELECT * FROM api_keys WHERE id = ?").get(id);
    return row ? toPublicApiKey(mapApiKeyRow(row)) : null;
  }

  async listApiKeys(userEmail?: string): Promise<ApiKeyRecord[]> {
    const rows = userEmail
      ? this.conn()
          .prepare("SELECT * FROM api_keys WHERE user_email = ? ORDER BY created_at DESC")
          .all(userEmail.toLowerCase())
      : this.conn().prepare("SELECT * FROM api_keys ORDER BY created_at DESC").all();
    return rows.map((r) => toPublicApiKey(mapApiKeyRow(r)));
  }

  async touchApiKeyLastUsed(id: string, usedAt: string): Promise<void> {
    this.conn().prepare("UPDATE api_keys SET last_used_at = ? WHERE id = ?").run(usedAt, id);
  }

  async revokeApiKey(id: string, revokedAt: string): Promise<boolean> {
    const res = this.conn()
      .prepare("UPDATE api_keys SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL")
      .run(revokedAt, id);
    return res.changes > 0;
  }
}
