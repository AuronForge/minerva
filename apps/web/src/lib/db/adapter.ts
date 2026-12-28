import type {
  ApiKeyRecord,
  ArtifactAccessMode,
  ArtifactAnalyticsEvent,
  ArtifactComment,
  ArtifactRecord,
  ArtifactType,
  ArtifactVersion,
  CommentStatus,
  PermissionEntry,
  PermissionRole,
  ProjectRecord,
  UserRecord,
} from "@minerva/shared";

export interface OtpCodeRecord {
  id: string;
  email: string;
  codeHash: string;
  expiresAt: string;
  attempts: number;
  consumedAt: string | null;
  createdAt: string;
}

export interface ListArtifactsRawFilter {
  search?: string;
  type?: ArtifactType;
  accessMode?: ArtifactAccessMode;
  projectId?: string;
  label?: string;
}

export interface UpdateArtifactPatch {
  title?: string;
  description?: string | null;
  projectId?: string | null;
  accessMode?: ArtifactAccessMode;
  labels?: string[];
  publishedVersion?: string | null;
  latestVersion?: string;
  allowMcpRead?: boolean;
  updatedAt: string;
}

export interface UpdateProjectPatch {
  name?: string;
  description?: string | null;
  clientName?: string | null;
  clientLogoUrl?: string | null;
  brandColor?: string | null;
  customDomain?: string | null;
  updatedAt: string;
}

export interface StoredApiKeyRecord extends ApiKeyRecord {
  keyHash: string;
}

export interface DatabaseAdapter {
  readonly dialect: "sqlite" | "postgres";
  init(): Promise<void>;

  // Users
  upsertUser(input: { id: string; email: string; name?: string | null; isAdmin?: boolean; createdAt: string }): Promise<UserRecord>;
  getUserByEmail(email: string): Promise<UserRecord | null>;

  // OTP
  createOtpCode(record: OtpCodeRecord): Promise<void>;
  getLatestActiveOtp(email: string): Promise<OtpCodeRecord | null>;
  incrementOtpAttempts(id: string): Promise<void>;
  consumeOtpCode(id: string, consumedAt: string): Promise<void>;

  // Projects
  createProject(record: ProjectRecord): Promise<ProjectRecord>;
  getProjectBySlug(slug: string): Promise<ProjectRecord | null>;
  getProjectById(id: string): Promise<ProjectRecord | null>;
  getProjectByCustomDomain(domain: string): Promise<ProjectRecord | null>;
  listProjects(): Promise<ProjectRecord[]>;
  updateProject(slug: string, patch: UpdateProjectPatch): Promise<ProjectRecord | null>;
  deleteProject(slug: string): Promise<boolean>;
  listProjectPermissions(projectId: string): Promise<PermissionEntry[]>;
  upsertProjectPermission(projectId: string, entry: PermissionEntry): Promise<PermissionEntry>;
  deleteProjectPermission(projectId: string, emailOrDomain: string): Promise<boolean>;

  // Artifacts
  getArtifactBySlug(slug: string): Promise<ArtifactRecord | null>;
  getArtifactById(id: string): Promise<ArtifactRecord | null>;
  listArtifacts(filter: ListArtifactsRawFilter): Promise<ArtifactRecord[]>;
  createArtifact(record: Omit<ArtifactRecord, "viewCount">): Promise<ArtifactRecord>;
  updateArtifact(slug: string, patch: UpdateArtifactPatch): Promise<ArtifactRecord | null>;
  incrementViewCount(slug: string): Promise<void>;
  deleteArtifact(slug: string): Promise<boolean>;

  // Artifact Permissions
  listArtifactPermissions(artifactId: string): Promise<PermissionEntry[]>;
  upsertArtifactPermission(artifactId: string, entry: PermissionEntry): Promise<PermissionEntry>;
  deleteArtifactPermission(artifactId: string, emailOrDomain: string): Promise<boolean>;

  // Versions
  createVersion(version: ArtifactVersion): Promise<ArtifactVersion>;
  listVersions(artifactId: string): Promise<ArtifactVersion[]>;
  getVersion(artifactId: string, version: string): Promise<ArtifactVersion | null>;
  markVersionPublished(
    artifactId: string,
    version: string,
    publishedByEmail: string,
    publishedAt: string
  ): Promise<ArtifactVersion | null>;

  // Comments (US-19 / US-21)
  listComments(
    artifactId: string,
    filter?: { version?: string; status?: CommentStatus; sectionId?: string }
  ): Promise<ArtifactComment[]>;
  getCommentById(commentId: string): Promise<ArtifactComment | null>;
  createComment(comment: ArtifactComment): Promise<ArtifactComment>;
  updateCommentStatus(
    commentId: string,
    status: CommentStatus,
    resolvedByEmail: string | null,
    resolvedAt: string | null
  ): Promise<ArtifactComment | null>;
  deleteComment(commentId: string): Promise<boolean>;

  // Analytics (US-26)
  recordAnalyticsEvent(event: ArtifactAnalyticsEvent): Promise<void>;
  listAnalyticsEvents(artifactId: string, sinceIso?: string): Promise<ArtifactAnalyticsEvent[]>;

  // Personal / Scoped API Keys (RM-08)
  createApiKey(record: StoredApiKeyRecord): Promise<ApiKeyRecord>;
  getApiKeyByHash(keyHash: string): Promise<StoredApiKeyRecord | null>;
  getApiKeyById(id: string): Promise<ApiKeyRecord | null>;
  listApiKeys(userEmail?: string): Promise<ApiKeyRecord[]>;
  touchApiKeyLastUsed(id: string, usedAt: string): Promise<void>;
  revokeApiKey(id: string, revokedAt: string): Promise<boolean>;
}
